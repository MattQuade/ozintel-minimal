/**
 * Matt Quade trip log: start, stop, distance, speed, route.
 * Run: npx tsx src/lib/locationShare/runTripLogFixtures.ts
 */

import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { googleMapsRouteUrl } from "./mapsUrls";
import {
  parseFix,
  recordDriverFix,
  startDriverShare,
  stopDriverShare,
} from "./store";
import { readMattTripLog, tripLogEnabledFor } from "./tripLog";

type Check = { name: string; ok: boolean; detail: string };

function eq(name: string, actual: unknown, expected: unknown): Check {
  const ok = actual === expected;
  return {
    name,
    ok,
    detail: ok ? String(actual) : `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  };
}

function near(name: string, actual: number, expected: number, slack: number): Check {
  const ok = Math.abs(actual - expected) <= slack;
  return {
    name,
    ok,
    detail: ok ? String(actual) : `expected ${expected} ± ${slack}, got ${actual}`,
  };
}

async function main() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ozintel-trip-log-"));
  process.env.OZINTEL_DATA_DIR = dir;
  const checks: Check[] = [];

  checks.push(eq("trip log is on for Matt", tripLogEnabledFor("mattquade2000@gmail.com"), true));
  checks.push(eq("trip log is off for Leo", tripLogEnabledFor("leo@example.com"), false));

  await startDriverShare({
    driverEmail: "leo@example.com",
    driverName: "Leo Quade",
    viewerEmail: "mattquade2000@gmail.com",
    viewerName: "Matt Quade",
  });
  const leoFix = parseFix({ lat: -34.02029, lng: 146.83423, accuracy: 8 });
  if (!leoFix) throw new Error("leo");
  await recordDriverFix("leo@example.com", leoFix);
  const afterLeo = await readMattTripLog();
  checks.push(eq("Leo sharing does not start Matt's trip log", afterLeo.latest, null));
  await stopDriverShare("leo@example.com");

  await startDriverShare({
    driverEmail: "mattquade2000@gmail.com",
    driverName: "Matt Quade",
    viewerEmail: "mattquade2000@gmail.com",
    viewerName: "Matt Quade",
  });
  const started = await readMattTripLog();
  checks.push(eq("Matt start opens a trip", Boolean(started.latest && !started.latest.stoppedAt), true));
  checks.push(eq("new trip starts at 0 km", started.latest?.distanceM, 0));

  const first = parseFix({ lat: -34.02, lng: 146.83, accuracy: 6 });
  if (!first) throw new Error("first");
  await recordDriverFix("mattquade2000@gmail.com", first);
  const afterFirst = await readMattTripLog();
  checks.push(eq("first GPS point is kept", afterFirst.latest?.points.length, 1));

  await new Promise((resolve) => setTimeout(resolve, 1100));
  const second = parseFix({ lat: -34.02022, lng: 146.83, accuracy: 6 });
  if (!second) throw new Error("second");
  await recordDriverFix("mattquade2000@gmail.com", second);
  const afterMove = await readMattTripLog();
  checks.push(eq("moved GPS adds a route point", afterMove.latest?.points.length, 2));
  checks.push(near("distance grows after a move", afterMove.latest?.distanceM ?? 0, 24, 8));
  checks.push(
    eq("current speed is recorded", (afterMove.latest?.currentSpeedKmh ?? 0) > 0, true)
  );
  checks.push(
    eq("current speed stays in a truck range", (afterMove.latest?.currentSpeedKmh ?? 0) <= 160, true)
  );

  const jump = parseFix({ lat: -34.04, lng: 146.83, accuracy: 6 });
  if (!jump) throw new Error("jump");
  await recordDriverFix("mattquade2000@gmail.com", jump);
  const afterJump = await readMattTripLog();
  checks.push(eq("GPS jump still adds a route point", afterJump.latest?.points.length, 3));
  checks.push(eq("GPS jump does not inflate distance", afterJump.latest?.distanceM, afterMove.latest?.distanceM));

  const still = parseFix({ lat: -34.04, lng: 146.83, accuracy: 6 });
  if (!still) throw new Error("still");
  await recordDriverFix("mattquade2000@gmail.com", still);
  const afterStill = await readMattTripLog();
  checks.push(eq("stationary ping does not add a route point", afterStill.latest?.points.length, 3));
  checks.push(eq("stationary ping sets speed to 0", afterStill.latest?.currentSpeedKmh, 0));
  checks.push(eq("stationary ping keeps distance", afterStill.latest?.distanceM, afterJump.latest?.distanceM));

  const tripFile = path.join(dir, "location-share", "trips", "matt.json");
  const stored = JSON.parse(await fs.readFile(tripFile, "utf8")) as {
    latest: { lastFixAt: string | null; currentSpeedKmh: number };
  };
  stored.latest.lastFixAt = new Date(Date.now() - 30000).toISOString();
  stored.latest.currentSpeedKmh = 74;
  await fs.writeFile(tripFile, JSON.stringify(stored, null, 2), "utf8");
  const stale = await readMattTripLog();
  checks.push(eq("stale GPS sets speed now to 0", stale.latest?.currentSpeedKmh, 0));

  await stopDriverShare("mattquade2000@gmail.com");
  const stopped = await readMattTripLog();
  checks.push(eq("stop writes a stop time", Boolean(stopped.latest?.stoppedAt), true));
  checks.push(eq("stopped trip keeps the route", stopped.latest?.points.length, 3));
  checks.push(eq("stopped speed is 0", stopped.latest?.currentSpeedKmh, 0));

  const routeUrl = googleMapsRouteUrl(stopped.latest?.points ?? []);
  checks.push(eq("route link opens Google Maps directions", routeUrl.includes("/maps/dir/"), true));

  await startDriverShare({
    driverEmail: "mattquade2000@gmail.com",
    driverName: "Matt Quade",
    viewerEmail: "mattquade2000@gmail.com",
    viewerName: "Matt Quade",
  });
  const nextTrip = await readMattTripLog();
  checks.push(eq("next start keeps the previous trip", Boolean(nextTrip.previous?.stoppedAt), true));
  checks.push(eq("next start opens a fresh trip", nextTrip.latest?.points.length, 0));
  await stopDriverShare("mattquade2000@gmail.com");

  const failed = checks.filter((check) => !check.ok);
  for (const check of checks) {
    console.log(`${check.ok ? "ok" : "FAIL"} ${check.name} (${check.detail})`);
  }
  if (failed.length) {
    process.exitCode = 1;
  }
}

void main();
