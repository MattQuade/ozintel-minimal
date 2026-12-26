/** Distance, speed, and precise-GPS checks for phone tracking. */

export const PRECISE_MAX_ACCURACY_M = 100;
export const JITTER_M = 8;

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
  if (fix.accuracy == null) return true;
  return Number.isFinite(fix.accuracy) && fix.accuracy <= PRECISE_MAX_ACCURACY_M;
}

export function addTripDistance(
  previousM: number,
  last: { lat: number; lng: number } | null,
  next: { lat: number; lng: number }
): number {
  if (!last) return previousM;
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
