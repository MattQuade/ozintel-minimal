import { promises as fs } from "fs";
import path from "path";
import { getDataDir } from "@/lib/dataPaths";
import {
  addTripDistance,
  averageSpeedKmh,
  type GpsFix,
} from "@/lib/phoneTracking/geo";

export type TripPoint = { lat: number; lng: number; at: number };

export type PhoneTrip = {
  startedAt: number;
  stoppedAt: number | null;
  distanceM: number;
  points: TripPoint[];
};

export type TrackedPhone = {
  email: string;
  name: string;
  sharing: boolean;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  updatedAt: number | null;
  trip: PhoneTrip | null;
};

type StoreFile = { phones: Record<string, TrackedPhone> };

const MAX_POINTS = 2000;

let writeChain: Promise<unknown> = Promise.resolve();

function storePath(): string {
  return path.join(getDataDir(), "phone-tracking.json");
}

function emailKey(email: string): string {
  return email.trim().toLowerCase();
}

async function readStore(): Promise<StoreFile> {
  try {
    const raw = await fs.readFile(storePath(), "utf8");
    const parsed = JSON.parse(raw || '{"phones":{}}') as StoreFile;
    return { phones: parsed.phones && typeof parsed.phones === "object" ? parsed.phones : {} };
  } catch {
    return { phones: {} };
  }
}

async function writeStore(store: StoreFile): Promise<void> {
  await fs.mkdir(getDataDir(), { recursive: true });
  await fs.writeFile(storePath(), JSON.stringify(store), "utf8");
}

function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeChain.then(fn, fn);
  writeChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function emptyPhone(email: string, name: string): TrackedPhone {
  return {
    email,
    name,
    sharing: false,
    lat: null,
    lng: null,
    accuracy: null,
    updatedAt: null,
    trip: null,
  };
}

export function publicPhone(phone: TrackedPhone) {
  const trip = phone.trip;
  const endedAt = trip?.stoppedAt || trip?.startedAt || 0;
  const startedAt = trip?.startedAt || 0;
  return {
    email: phone.email,
    name: phone.name,
    sharing: phone.sharing,
    lat: phone.lat,
    lng: phone.lng,
    accuracy: phone.accuracy,
    updatedAt: phone.updatedAt,
    trip: trip
      ? {
          startedAt: trip.startedAt,
          stoppedAt: trip.stoppedAt,
          distanceM: trip.distanceM,
          averageSpeedKmh: averageSpeedKmh(
            trip.distanceM,
            startedAt,
            trip.stoppedAt || Date.now()
          ),
          pointCount: trip.points.length,
        }
      : null,
  };
}

export async function listTrackedPhones(): Promise<TrackedPhone[]> {
  const store = await readStore();
  return Object.values(store.phones).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
}

export async function startPhoneShare(
  email: string,
  name: string
): Promise<TrackedPhone> {
  return withLock(async () => {
    const store = await readStore();
    const key = emailKey(email);
    const current = store.phones[key] || emptyPhone(key, name);
    const now = Date.now();
    current.name = name;
    current.email = key;
    current.sharing = true;
    current.trip = {
      startedAt: now,
      stoppedAt: null,
      distanceM: 0,
      points: [],
    };
    store.phones[key] = current;
    await writeStore(store);
    return current;
  });
}

export async function stopPhoneShare(email: string): Promise<TrackedPhone | null> {
  return withLock(async () => {
    const store = await readStore();
    const key = emailKey(email);
    const current = store.phones[key];
    if (!current) return null;
    current.sharing = false;
    if (current.trip && current.trip.stoppedAt == null) {
      current.trip.stoppedAt = Date.now();
    }
    store.phones[key] = current;
    await writeStore(store);
    return current;
  });
}

export async function recordPhoneFix(
  email: string,
  name: string,
  fix: GpsFix
): Promise<TrackedPhone | null> {
  return withLock(async () => {
    const store = await readStore();
    const key = emailKey(email);
    const current = store.phones[key];
    if (!current?.sharing) return current || null;
    current.name = name;
    current.lat = fix.lat;
    current.lng = fix.lng;
    current.accuracy = fix.accuracy;
    current.updatedAt = fix.at;
    if (current.trip && current.trip.stoppedAt == null) {
      const last = current.trip.points[current.trip.points.length - 1] || null;
      current.trip.distanceM = addTripDistance(current.trip.distanceM, last, fix);
      if (!last || addTripDistance(0, last, fix) > 0 || fix.at - last.at >= 15000) {
        current.trip.points.push({ lat: fix.lat, lng: fix.lng, at: fix.at });
        if (current.trip.points.length > MAX_POINTS) {
          current.trip.points = current.trip.points.slice(-MAX_POINTS);
        }
      }
    }
    store.phones[key] = current;
    await writeStore(store);
    return current;
  });
}
