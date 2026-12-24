/**
 * Truck location stays with the designated viewer only.
 * Run: npx tsx src/lib/locationShare/runLocationShareFixtures.ts
 */

import { promises as fs } from "fs";
import os from "os";
import path from "path";
import {
  listSharesForViewer,
  parseFix,
  readDriverShare,
  recordDriverFix,
  startDriverShare,
  stopDriverShare,
} from "./store";

type Check = { name: string; ok: boolean; detail: string };

function eq(name: string, actual: unknown, expected: unknown): Check {
  const ok = actual === expected;
  return {
    name,
    ok,
    detail: ok ? String(actual) : `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  };
}

async function main() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ozintel-location-share-"));
  process.env.OZINTEL_DATA_DIR = dir;
  const checks: Check[] = [];

  const started = await startDriverShare({
    driverEmail: "mattquade2000@gmail.com",
    driverName: "Matt Quade",
    viewerEmail: "watcher@example.com",
    viewerName: "Watcher",
  });
  checks.push(eq("share starts active", started.active, true));

  const ping = parseFix({ lat: -33.8688, lng: 151.2093, accuracy: 8 });
  checks.push(eq("valid sydney fix", Boolean(ping), true));
  if (!ping) throw new Error("fix");
  const recorded = await recordDriverFix("mattquade2000@gmail.com", ping);
  checks.push(eq("driver ping accepted", recorded.ok, true));
  const firstAt = recorded.ok ? recorded.share.last?.at : "";
  const heartbeatFix = parseFix({ lat: -33.8688, lng: 151.2093, accuracy: 8 });
  if (!heartbeatFix) throw new Error("heartbeat");
  const heartbeat = await recordDriverFix("mattquade2000@gmail.com", heartbeatFix);
  checks.push(eq("stationary ping accepted", heartbeat.ok, true));
  if (heartbeat.ok) {
    checks.push(eq("stationary ping keeps coordinates", heartbeat.share.last?.lat, -33.8688));
    checks.push(eq("stationary ping does not refresh time", heartbeat.share.last?.at, firstAt));
    checks.push(eq("stationary ping is skipped", heartbeat.skipped, true));
  }

  const coarse = parseFix({ lat: -35.11711711711712, lng: 147.34202819806308, accuracy: 2000 });
  if (!coarse) throw new Error("coarse");
  await recordDriverFix("mattquade2000@gmail.com", coarse);
  const precise = parseFix({ lat: -35.11712, lng: 147.34203, accuracy: 10 });
  if (!precise) throw new Error("precise");
  const upgraded = await recordDriverFix("mattquade2000@gmail.com", precise);
  checks.push(eq("precise fix replaces coarse nearby point", upgraded.ok && !upgraded.skipped, true));
  if (upgraded.ok) {
    checks.push(eq("upgraded fix keeps precise accuracy", upgraded.share.last?.accuracy, 10));
  }

  const moved = parseFix({ lat: -33.87, lng: 151.211, accuracy: 7 });
  if (!moved) throw new Error("moved");
  const stale = parseFix({ lat: -33.8688, lng: 151.2093, accuracy: 8 });
  if (!stale) throw new Error("stale");
  await Promise.all([
    recordDriverFix("mattquade2000@gmail.com", moved),
    recordDriverFix("mattquade2000@gmail.com", stale),
  ]);
  const afterRace = await readDriverShare("mattquade2000@gmail.com");
  checks.push(eq("concurrent pings keep valid share", Boolean(afterRace?.active && afterRace.last), true));

  const watcherSees = await listSharesForViewer("watcher@example.com");
  checks.push(eq("designated viewer sees one share", watcherSees.length, 1));
  checks.push(eq("viewer sees driver name", watcherSees[0]?.driverName, "Matt Quade"));

  const strangerSees = await listSharesForViewer("other@example.com");
  checks.push(eq("other user sees nothing", strangerSees.length, 0));

  await startDriverShare({
    driverEmail: "leo@example.com",
    driverName: "Leo Quade",
    viewerEmail: "watcher@example.com",
    viewerName: "Watcher",
  });
  const leoPing = parseFix({ lat: -34.02029, lng: 146.83423, accuracy: 9 });
  if (!leoPing) throw new Error("leo fix");
  const leoRecorded = await recordDriverFix("leo@example.com", leoPing);
  checks.push(eq("second driver ping accepted", leoRecorded.ok, true));
  const watcherSeesTwo = await listSharesForViewer("watcher@example.com");
  checks.push(eq("designated viewer sees two shares", watcherSeesTwo.length, 2));
  checks.push(
    eq(
      "viewer sees both driver names",
      watcherSeesTwo.map((share) => share.driverName).sort().join(","),
      "Leo Quade,Matt Quade"
    )
  );

  await Promise.all([
    startDriverShare({
      driverEmail: "mattquade2000@gmail.com",
      driverName: "Matt Quade",
      viewerEmail: "watcher@example.com",
      viewerName: "Watcher",
    }),
    startDriverShare({
      driverEmail: "john@example.com",
      driverName: "John Quade",
      viewerEmail: "watcher@example.com",
      viewerName: "Watcher",
    }),
  ]);
  const watcherSeesConcurrent = await listSharesForViewer("watcher@example.com");
  checks.push(eq("concurrent starts keep every phone", watcherSeesConcurrent.length, 3));

  await stopDriverShare("leo@example.com");
  const watcherAfterLeoStop = await listSharesForViewer("watcher@example.com");
  checks.push(eq("stopping one phone leaves the others", watcherAfterLeoStop.length, 2));
  await stopDriverShare("john@example.com");

  await stopDriverShare("mattquade2000@gmail.com");
  const afterStop = await readDriverShare("mattquade2000@gmail.com");
  checks.push(eq("stop clears active", afterStop?.active, false));
  checks.push(eq("stop clears last fix", afterStop?.last, null));
  const watcherAfter = await listSharesForViewer("watcher@example.com");
  checks.push(eq("viewer loses share after stop", watcherAfter.length, 0));

  const latePing = await recordDriverFix("mattquade2000@gmail.com", ping);
  checks.push(eq("ping rejected after stop", latePing.ok, false));

  await startDriverShare({
    driverEmail: "mattquade2000@gmail.com",
    driverName: "Matt Quade",
    viewerEmail: "mattquade2000@gmail.com",
    viewerName: "Matt Quade",
  });
  const selfPing = parseFix({ lat: -34.02029, lng: 146.83423, accuracy: 6 });
  if (!selfPing) throw new Error("self fix");
  const selfRecorded = await recordDriverFix("mattquade2000@gmail.com", selfPing);
  checks.push(eq("self-share ping accepted", selfRecorded.ok, true));
  const selfSees = await listSharesForViewer("mattquade2000@gmail.com");
  checks.push(eq("driver can watch their own phone", selfSees.length, 1));
  checks.push(eq("self-share keeps driver name", selfSees[0]?.driverName, "Matt Quade"));
  await stopDriverShare("mattquade2000@gmail.com");
  const selfAfterStop = await listSharesForViewer("mattquade2000@gmail.com");
  checks.push(eq("self-share stop clears own viewer", selfAfterStop.length, 0));

  const failed = checks.filter((check) => !check.ok);
  for (const check of checks) {
    console.log(`${check.ok ? "ok" : "FAIL"} ${check.name} (${check.detail})`);
  }
  if (failed.length) {
    process.exitCode = 1;
  }
}

void main();
