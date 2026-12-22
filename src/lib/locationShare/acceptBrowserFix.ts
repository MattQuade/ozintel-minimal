/**
 * Decide whether a browser GPS callback is a new truck position.
 * iPhone Safari often answers a new watch with the first cached point.
 */

export const GPS_MOVE_M = 3;
export const GPS_CACHE_CALLBACK_MS = 900;

export type GpsPoint = {
  lat: number;
  lng: number;
};

export function metresBetween(a: GpsPoint, b: GpsPoint): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function browserFixMoved(
  previous: GpsPoint | null,
  next: GpsPoint,
  minMetres = GPS_MOVE_M
): boolean {
  if (!previous) return true;
  return metresBetween(previous, next) >= minMetres;
}

/** An instant repeat of the last point is the Safari cache. Keep waiting. */
export function isCachedBrowserCallback(
  previous: GpsPoint | null,
  next: GpsPoint,
  elapsedMs: number
): boolean {
  if (!previous) return false;
  if (browserFixMoved(previous, next)) return false;
  return elapsedMs < GPS_CACHE_CALLBACK_MS;
}
