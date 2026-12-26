import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { getDataDir } from "@/lib/dataPaths";
import {
  addTripDistance,
  averageSpeedKmh,
  isPlausibleStep,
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
  tokenHash: string | null;
};

type StoreFile = { phones: Record<string, TrackedPhone> };

const MAX_POINTS = 2000;

let writeChain: Promise<unknown> = Promise.resolve();

function storePath(): string {
  return path.join(getDataDir(), "phone-tracking.json");
}

function backupPath(): string {
  return `${storePath()}.bak`;
}

function tempPath(): string {
  return `${storePath()}.tmp`;
}

function emailKey(email: string): string {
  return email.trim().toLowerCase();
}

export function hashTrackingToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function hashesMatch(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function emptyStore(): StoreFile {
  return { phones: {} };
}

function normalizeStore(parsed: StoreFile): StoreFile {
  return {
    phones: parsed.phones && typeof parsed.phones === "object" ? parsed.phones : {},
  };
}

async function readStoreFile(file: string): Promise<StoreFile> {
  const raw = await fs.readFile(file, "utf8");
  return normalizeStore(JSON.parse(raw || '{"phones":{}}') as StoreFile);
}

async function readStore(): Promise<StoreFile> {
  try {
    return await readStoreFile(storePath());
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      try {
        return await readStoreFile(backupPath());
      } catch {
        return emptyStore();
      }
    }
    try {
      return await readStoreFile(backupPath());
    } catch {
      throw new Error("Phone tracking store could not be read.");
    }
  }
}

async function writeStore(store: StoreFile): Promise<void> {
  await fs.mkdir(getDataDir(), { recursive: true });
  const dest = storePath();
  const tmp = tempPath();
  await fs.writeFile(tmp, JSON.stringify(store), "utf8");
  try {
    await fs.copyFile(dest, backupPath());
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  await fs.rename(tmp, dest);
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
    tokenHash: null,
  };
}

export function publicPhone(phone: TrackedPhone) {
  const trip = phone.trip;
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
  return withLock(async () => {
    const store = await readStore();
    return Object.values(store.phones).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  });
}

export async function findPhoneByTrackingToken(
  token: string
): Promise<TrackedPhone | null> {
  const trimmed = token.trim();
  if (!trimmed) return null;
  const hashed = hashTrackingToken(trimmed);
  return withLock(async () => {
    const store = await readStore();
    for (const phone of Object.values(store.phones)) {
      if (phone.tokenHash && hashesMatch(phone.tokenHash, hashed)) {
        return phone;
      }
    }
    return null;
  });
}

export async function startPhoneShare(
  email: string,
  name: string
): Promise<{ phone: TrackedPhone; token: string }> {
  return withLock(async () => {
    const store = await readStore();
    const key = emailKey(email);
    const current = store.phones[key] || emptyPhone(key, name);
    const now = Date.now();
    const token = randomBytes(32).toString("hex");
    current.name = name;
    current.email = key;
    current.sharing = true;
    current.tokenHash = hashTrackingToken(token);
    if (!current.trip || current.trip.stoppedAt != null) {
      current.trip = {
        startedAt: now,
        stoppedAt: null,
        distanceM: 0,
        points: [],
      };
    }
    store.phones[key] = current;
    await writeStore(store);
    return { phone: current, token };
  });
}

export async function stopPhoneShare(email: string): Promise<TrackedPhone | null> {
  return withLock(async () => {
    const store = await readStore();
    const key = emailKey(email);
    const current = store.phones[key];
    if (!current) return null;
    current.sharing = false;
    current.tokenHash = null;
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
    if (current.updatedAt != null && fix.at + 1000 < current.updatedAt) {
      return current;
    }
    const last = current.trip?.points[current.trip.points.length - 1] || null;
    if (last && fix.at + 1000 < last.at) return current;
    if (
      last &&
      !isPlausibleStep(last, { lat: fix.lat, lng: fix.lng, at: fix.at })
    ) {
      return current;
    }
    current.name = name;
    current.lat = fix.lat;
    current.lng = fix.lng;
    current.accuracy = fix.accuracy;
    current.updatedAt = fix.at;
    if (current.trip && current.trip.stoppedAt == null) {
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
