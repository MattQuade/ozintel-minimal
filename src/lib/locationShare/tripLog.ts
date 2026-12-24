/**
 * Simple trip log for Matt Quade only.
 * One small file. Ping writes this file only when Matt is the sharing driver.
 */
import { promises as fs } from "fs";
import path from "path";
import { getDataDir } from "@/lib/dataPaths";
import { metresBetween } from "@/lib/locationShare/acceptBrowserFix";

type TripFix = {
  lat: number;
  lng: number;
  at: string;
};

export const TRIP_LOG_DRIVER_EMAIL = "mattquade2000@gmail.com";

const MIN_MOVE_M = 3;
const MAX_POINTS = 2500;
const MAX_SPEED_KMH = 160;
const STALE_SPEED_MS = 20000;
const tripLocks = new Map<string, Promise<void>>();

export type TripPoint = {
  lat: number;
  lng: number;
  at: string;
};

export type TripLog = {
  id: string;
  driverEmail: string;
  driverName: string;
  startedAt: string;
  stoppedAt: string | null;
  distanceM: number;
  currentSpeedKmh: number;
  averageSpeedKmh: number;
  lastFixAt: string | null;
  points: TripPoint[];
};

type TripStore = {
  latest: TripLog | null;
  previous: TripLog | null;
};

export function tripLogEnabledFor(email: string): boolean {
  return email.trim().toLowerCase() === TRIP_LOG_DRIVER_EMAIL;
}

function tripPath(): string {
  return path.join(getDataDir(), "location-share", "trips", "matt.json");
}

async function withTripLock<T>(fn: () => Promise<T>): Promise<T> {
  const key = TRIP_LOG_DRIVER_EMAIL;
  const previous = tripLocks.get(key) ?? Promise.resolve();
  let release: () => void = () => undefined;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  tripLocks.set(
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

async function readStore(): Promise<TripStore> {
  try {
    const raw = await fs.readFile(tripPath(), "utf8");
    const parsed = JSON.parse(raw || "null") as TripStore | null;
    if (!parsed || typeof parsed !== "object") return { latest: null, previous: null };
    return {
      latest: parsed.latest ?? null,
      previous: parsed.previous ?? null,
    };
  } catch {
    return { latest: null, previous: null };
  }
}

async function writeStore(store: TripStore): Promise<void> {
  const file = tripPath();
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(store, null, 2), "utf8");
  await fs.rename(tmp, file);
}

function elapsedHours(startedAt: string, endedAt: string): number {
  const ms = new Date(endedAt).getTime() - new Date(startedAt).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return ms / 3_600_000;
}

function averageSpeedKmh(distanceM: number, startedAt: string, endedAt: string): number {
  const hours = elapsedHours(startedAt, endedAt);
  if (hours <= 0) return 0;
  return distanceM / 1000 / hours;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function withStats(trip: TripLog, endedAt: string): TripLog {
  return {
    ...trip,
    currentSpeedKmh: round1(trip.currentSpeedKmh),
    averageSpeedKmh: round1(averageSpeedKmh(trip.distanceM, trip.startedAt, endedAt)),
    distanceM: Math.round(trip.distanceM),
  };
}

function thinPoints(points: TripPoint[]): TripPoint[] {
  if (points.length <= MAX_POINTS) return points;
  const kept: TripPoint[] = [points[0]];
  const step = Math.ceil(points.length / (MAX_POINTS - 1));
  for (let i = step; i < points.length - 1; i += step) {
    kept.push(points[i]);
  }
  kept.push(points[points.length - 1]);
  return kept;
}

function newTrip(driverName: string, startedAt: string): TripLog {
  return {
    id: startedAt,
    driverEmail: TRIP_LOG_DRIVER_EMAIL,
    driverName,
    startedAt,
    stoppedAt: null,
    distanceM: 0,
    currentSpeedKmh: 0,
    averageSpeedKmh: 0,
    lastFixAt: null,
    points: [],
  };
}

export async function startMattTrip(driverName: string): Promise<TripLog> {
  return withTripLock(async () => {
    const store = await readStore();
    const startedAt = new Date().toISOString();
    const previous =
      store.latest && store.latest.stoppedAt
        ? store.latest
        : store.latest
          ? withStats({ ...store.latest, stoppedAt: startedAt, currentSpeedKmh: 0 }, startedAt)
          : store.previous;
    const latest = newTrip(driverName, startedAt);
    await writeStore({ latest, previous: previous ?? null });
    return latest;
  });
}

export async function stopMattTrip(): Promise<TripLog | null> {
  return withTripLock(async () => {
    const store = await readStore();
    if (!store.latest || store.latest.stoppedAt) return store.latest;
    const stoppedAt = new Date().toISOString();
    const latest = withStats(
      { ...store.latest, stoppedAt, currentSpeedKmh: 0 },
      stoppedAt
    );
    await writeStore({ latest, previous: store.previous });
    return latest;
  });
}

export async function recordMattTripFix(
  driverName: string,
  fix: TripFix,
  skipped: boolean
): Promise<TripLog> {
  return withTripLock(async () => {
    const store = await readStore();
    let latest = store.latest;
    if (!latest || latest.stoppedAt) {
      latest = newTrip(driverName, fix.at);
    }

    const lastPoint = latest.points[latest.points.length - 1] ?? null;
    let distanceM = latest.distanceM;
    let currentSpeedKmh = 0;
    let points = latest.points;

    if (!lastPoint) {
      points = [{ lat: fix.lat, lng: fix.lng, at: fix.at }];
    } else if (!skipped) {
      const moved = metresBetween(lastPoint, fix);
      if (moved >= MIN_MOVE_M) {
        const seconds =
          (new Date(fix.at).getTime() - new Date(lastPoint.at).getTime()) / 1000;
        const speedKmh = seconds > 0 ? (moved / seconds) * 3.6 : 0;
        points = thinPoints([...points, { lat: fix.lat, lng: fix.lng, at: fix.at }]);
        if (speedKmh > 0 && speedKmh <= MAX_SPEED_KMH) {
          currentSpeedKmh = speedKmh;
          distanceM += moved;
        }
      }
    }

    latest = withStats(
      {
        ...latest,
        distanceM,
        currentSpeedKmh,
        lastFixAt: fix.at,
        points,
      },
      fix.at
    );
    await writeStore({ latest, previous: store.previous });
    return latest;
  });
}

function withLiveSpeed(trip: TripLog): TripLog {
  if (trip.stoppedAt) return { ...trip, currentSpeedKmh: 0 };
  if (!trip.lastFixAt) return trip;
  const ageMs = Date.now() - new Date(trip.lastFixAt).getTime();
  if (Number.isFinite(ageMs) && ageMs > STALE_SPEED_MS) {
    return { ...trip, currentSpeedKmh: 0 };
  }
  return trip;
}

export async function readMattTripLog(): Promise<TripStore> {
  const store = await readStore();
  const now = new Date().toISOString();
  return {
    latest: store.latest
      ? withLiveSpeed(withStats(store.latest, store.latest.stoppedAt ?? now))
      : null,
    previous: store.previous
      ? withLiveSpeed(
          withStats(store.previous, store.previous.stoppedAt ?? store.previous.startedAt)
        )
      : null,
  };
}

export function publicTrip(trip: TripLog) {
  return {
    id: trip.id,
    driverName: trip.driverName,
    startedAt: trip.startedAt,
    stoppedAt: trip.stoppedAt,
    distanceM: trip.distanceM,
    distanceKm: round1(trip.distanceM / 1000),
    currentSpeedKmh: trip.currentSpeedKmh,
    averageSpeedKmh: trip.averageSpeedKmh,
    lastFixAt: trip.lastFixAt,
    pointCount: trip.points.length,
    start: trip.points[0] ?? null,
    end: trip.points[trip.points.length - 1] ?? null,
    points: trip.points,
  };
}
