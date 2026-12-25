/**
 * Decide whether a browser GPS callback is a new truck position.
 * Chrome on Android can repeat the first point with an old timestamp.
 */

export const GPS_MOVE_M = 3;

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

/** Keep the live-map pin still until the truck actually moves. */
export function liveMapPinMoved(
  previous: GpsPoint | null,
  next: GpsPoint,
  minMetres = GPS_MOVE_M
): boolean {
  return browserFixMoved(previous, next, minMetres);
}

export type AccuracyFix = GpsPoint & {
  accuracy: number | null;
};

/** A precise GPS point should replace a coarse network point even if it is nearby. */
/** Android approximate location is snapped to a 2 km grid and reports about 2000 m. */
export function isCoarseFix(accuracy: number | null | undefined): boolean {
  return accuracy != null && Number.isFinite(accuracy) && accuracy >= 1000;
}

export function accuracyImproved(
  previous: number | null | undefined,
  next: number | null | undefined
): boolean {
  if (next == null || !Number.isFinite(next) || next < 0) return false;
  if (previous == null || !Number.isFinite(previous)) return next <= 50;
  return previous >= 100 && next <= 50 && next + 25 < previous;
}

export function browserFixWorthPosting(
  previous: AccuracyFix | null,
  next: AccuracyFix,
  lastPostedAt: number,
  now: number,
  heartbeatMs = 8000
): boolean {
  if (!previous) return true;
  if (browserFixMoved(previous, next)) return true;
  if (accuracyImproved(previous.accuracy, next.accuracy)) return true;
  // Retry even if the first post never landed. lastPostedAt stays 0 until a ping succeeds.
  return now - lastPostedAt >= heartbeatMs;
}
