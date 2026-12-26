/** Distance, speed, and precise-GPS checks for phone tracking. */

export const PRECISE_MAX_ACCURACY_M = 100;
export const JITTER_M = 8;
/** About 198 km/h. Faster jumps are treated as GPS teleports. */
export const MAX_SPEED_MPS = 55;

export type GpsFix = {
  lat: number;
  lng: number;
  accuracy: number | null;
  at: number;
};

export function metresBetween(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function isPreciseFix(fix: {
  lat: number;
  lng: number;
  accuracy: number | null;
}): boolean {
  if (!Number.isFinite(fix.lat) || !Number.isFinite(fix.lng)) return false;
  if (fix.lat < -90 || fix.lat > 90 || fix.lng < -180 || fix.lng > 180) {
    return false;
  }
  if (fix.accuracy == null) return false;
  return (
    Number.isFinite(fix.accuracy) &&
    fix.accuracy > 0 &&
    fix.accuracy <= PRECISE_MAX_ACCURACY_M
  );
}

export function isPlausibleStep(
  last: { lat: number; lng: number; at: number },
  next: { lat: number; lng: number; at: number }
): boolean {
  const dtSec = Math.max(1, (next.at - last.at) / 1000);
  const maxM = Math.max(80, MAX_SPEED_MPS * dtSec + 50);
  return metresBetween(last, next) <= maxM;
}

export function addTripDistance(
  previousM: number,
  last: { lat: number; lng: number; at?: number } | null,
  next: { lat: number; lng: number; at?: number }
): number {
  if (!last) return previousM;
  if (
    last.at != null &&
    next.at != null &&
    !isPlausibleStep(
      { lat: last.lat, lng: last.lng, at: last.at },
      { lat: next.lat, lng: next.lng, at: next.at }
    )
  ) {
    return previousM;
  }
  const step = metresBetween(last, next);
  if (step < JITTER_M) return previousM;
  return previousM + step;
}

export function averageSpeedKmh(
  distanceM: number,
  startedAt: number,
  endedAt: number
): number {
  const hours = (endedAt - startedAt) / 3_600_000;
  if (!(hours > 0) || !(distanceM > 0)) return 0;
  return distanceM / 1000 / hours;
}

export function formatDistance(distanceM: number): string {
  if (distanceM < 1000) return `${Math.round(distanceM)} m`;
  return `${(distanceM / 1000).toFixed(2)} km`;
}

export function formatSpeed(kmh: number): string {
  return `${kmh.toFixed(1)} km/h`;
}

export function formatWhen(at: number | null): string {
  if (!at) return "—";
  return new Date(at).toLocaleString("en-AU", {
    timeZone: "Australia/Sydney",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}

/** Strict ping body parse. Missing lat/lng stay invalid instead of becoming 0. */
export function parseGpsFix(body: unknown): GpsFix | null {
  if (!body || typeof body !== "object") return null;
  const raw = body as {
    lat?: unknown;
    lng?: unknown;
    accuracy?: unknown;
    at?: unknown;
  };
  const lat = asFiniteNumber(raw.lat);
  const lng = asFiniteNumber(raw.lng);
  const accuracy = asFiniteNumber(raw.accuracy);
  const at = asFiniteNumber(raw.at);
  if (lat == null || lng == null || accuracy == null || at == null) return null;
  if (at <= 0) return null;
  const fix = { lat, lng, accuracy, at };
  return isPreciseFix(fix) ? { lat, lng, accuracy, at } : null;
}
