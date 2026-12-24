/**
 * Live truck location. Each driver shares with one designated OzIntel viewer.
 * One viewer can watch several phones. Each request reads or writes one small file.
 */
import { promises as fs } from "fs";
import path from "path";
import { getDataDir } from "@/lib/dataPaths";
import { accuracyImproved } from "@/lib/locationShare/acceptBrowserFix";
import {
  recordMattTripFix,
  startMattTrip,
  stopMattTrip,
  tripLogEnabledFor,
} from "@/lib/locationShare/tripLog";

export type LocationFix = {
  lat: number;
  lng: number;
  accuracy: number | null;
  at: string;
};

export type DriverShare = {
  active: boolean;
  driverEmail: string;
  driverName: string;
  viewerEmail: string;
  viewerName: string;
  startedAt: string;
  last: LocationFix | null;
};

type ViewerIndex = {
  drivers: string[];
};

const MIN_MOVE_M = 3;
const driverLocks = new Map<string, Promise<void>>();
const viewerLocks = new Map<string, Promise<void>>();

async function withLock<T>(
  locks: Map<string, Promise<void>>,
  email: string,
  fn: () => Promise<T>
): Promise<T> {
  const key = email.trim().toLowerCase();
  const previous = locks.get(key) ?? Promise.resolve();
  let release: () => void = () => undefined;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  locks.set(
    key,
    previous.then(() => current)
  );
  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
}

async function withDriverLock<T>(email: string, fn: () => Promise<T>): Promise<T> {
  return withLock(driverLocks, email, fn);
}

async function withViewerLock<T>(email: string, fn: () => Promise<T>): Promise<T> {
  return withLock(viewerLocks, email, fn);
}

function safeEmailSegment(email: string): string {
  return String(email || "")
    .trim()
    .toLowerCase()
    .replace(/[/\\]/g, "_");
}

function shareRoot(): string {
  return path.join(getDataDir(), "location-share");
}

export function driverSharePath(email: string): string {
  return path.join(shareRoot(), "drivers", `${safeEmailSegment(email)}.json`);
}

export function viewerIndexPath(email: string): string {
  return path.join(shareRoot(), "viewers", `${safeEmailSegment(email)}.json`);
}

async function readJson<T>(file: string): Promise<T | null> {
  try {
    const raw = await fs.readFile(file, "utf8");
    return JSON.parse(raw || "null") as T;
  } catch {
    return null;
  }
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(value, null, 2), "utf8");
  await fs.rename(tmp, file);
}

export async function readDriverShare(
  driverEmail: string
): Promise<DriverShare | null> {
  const parsed = await readJson<DriverShare>(driverSharePath(driverEmail));
  if (!parsed || typeof parsed !== "object") return null;
  return parsed;
}

export async function readViewerDrivers(viewerEmail: string): Promise<string[]> {
  const parsed = await readJson<ViewerIndex>(viewerIndexPath(viewerEmail));
  if (!parsed || !Array.isArray(parsed.drivers)) return [];
  return parsed.drivers
    .map((email) => String(email || "").trim().toLowerCase())
    .filter(Boolean);
}

async function writeViewerDrivers(
  viewerEmail: string,
  drivers: string[]
): Promise<void> {
  const unique = [...new Set(drivers.map((email) => email.trim().toLowerCase()))];
  await writeJson(viewerIndexPath(viewerEmail), { drivers: unique });
}

async function addViewerDriver(
  viewerEmail: string,
  driverEmail: string
): Promise<void> {
  await withViewerLock(viewerEmail, async () => {
    const current = await readViewerDrivers(viewerEmail);
    if (current.includes(driverEmail)) return;
    await writeViewerDrivers(viewerEmail, [...current, driverEmail]);
  });
}

async function removeViewerDriver(
  viewerEmail: string,
  driverEmail: string
): Promise<void> {
  await withViewerLock(viewerEmail, async () => {
    const current = await readViewerDrivers(viewerEmail);
    const next = current.filter((email) => email !== driverEmail);
    if (next.length === current.length) return;
    await writeViewerDrivers(viewerEmail, next);
  });
}

export async function startDriverShare(input: {
  driverEmail: string;
  driverName: string;
  viewerEmail: string;
  viewerName: string;
}): Promise<DriverShare> {
  const driverEmail = input.driverEmail.trim().toLowerCase();
  const viewerEmail = input.viewerEmail.trim().toLowerCase();
  return withDriverLock(driverEmail, async () => {
    const previous = await readDriverShare(driverEmail);
    if (
      previous?.active &&
      previous.viewerEmail &&
      previous.viewerEmail !== viewerEmail
    ) {
      await removeViewerDriver(previous.viewerEmail, driverEmail);
    }
    const share: DriverShare = {
      active: true,
      driverEmail,
      driverName: input.driverName,
      viewerEmail,
      viewerName: input.viewerName,
      startedAt: new Date().toISOString(),
      last: previous?.active && previous.viewerEmail === viewerEmail ? previous.last : null,
    };
    await writeJson(driverSharePath(driverEmail), share);
    await addViewerDriver(viewerEmail, driverEmail);
    if (tripLogEnabledFor(driverEmail)) {
      await startMattTrip(input.driverName);
    }
    return share;
  });
}

export async function stopDriverShare(driverEmail: string): Promise<DriverShare | null> {
  const email = driverEmail.trim().toLowerCase();
  return withDriverLock(email, async () => {
    const previous = await readDriverShare(email);
    if (!previous) return null;
    if (previous.viewerEmail) {
      await removeViewerDriver(previous.viewerEmail, email);
    }
    const stopped: DriverShare = {
      ...previous,
      active: false,
      last: null,
    };
    await writeJson(driverSharePath(email), stopped);
    if (tripLogEnabledFor(email)) {
      await stopMattTrip();
    }
    return stopped;
  });
}

function metresBetween(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function parseFix(body: {
  lat?: unknown;
  lng?: unknown;
  accuracy?: unknown;
}): LocationFix | null {
  const lat = typeof body.lat === "number" ? body.lat : Number(body.lat);
  const lng = typeof body.lng === "number" ? body.lng : Number(body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  const accuracyRaw =
    body.accuracy == null || body.accuracy === ""
      ? null
      : Number(body.accuracy);
  const accuracy =
    accuracyRaw != null && Number.isFinite(accuracyRaw) && accuracyRaw >= 0
      ? accuracyRaw
      : null;
  return { lat, lng, accuracy, at: new Date().toISOString() };
}

export async function recordDriverFix(
  driverEmail: string,
  fix: LocationFix
): Promise<
  | { ok: true; share: DriverShare; skipped: boolean }
  | { ok: false; error: string; status: number }
> {
  const email = driverEmail.trim().toLowerCase();
  return withDriverLock(email, async () => {
    const share = await readDriverShare(email);
    if (!share?.active) {
      return { ok: false, error: "Location sharing is off.", status: 409 };
    }
    if (share.last) {
      const moved = metresBetween(share.last.lat, share.last.lng, fix.lat, fix.lng);
      const betterFix = accuracyImproved(share.last.accuracy, fix.accuracy);
      if (moved < MIN_MOVE_M && !betterFix) {
        // Repeating the same point is not a new truck position.
        if (tripLogEnabledFor(email)) {
          await recordMattTripFix(share.driverName, fix, true);
        }
        return { ok: true, share, skipped: true };
      }
    }
    const next: DriverShare = { ...share, last: fix };
    await writeJson(driverSharePath(email), next);
    if (tripLogEnabledFor(email)) {
      await recordMattTripFix(share.driverName, fix, false);
    }
    return { ok: true, share: next, skipped: false };
  });
}

export async function listSharesForViewer(
  viewerEmail: string
): Promise<DriverShare[]> {
  const viewer = viewerEmail.trim().toLowerCase();
  const drivers = await readViewerDrivers(viewer);
  const shares: DriverShare[] = [];
  for (const driverEmail of drivers) {
    const share = await readDriverShare(driverEmail);
    if (share?.active && share.viewerEmail === viewer) shares.push(share);
  }
  return shares;
}

export function publicShare(share: DriverShare) {
  return {
    active: share.active,
    driverEmail: share.driverEmail,
    driverName: share.driverName,
    viewerEmail: share.viewerEmail,
    viewerName: share.viewerName,
    startedAt: share.startedAt,
    last: share.last,
  };
}
