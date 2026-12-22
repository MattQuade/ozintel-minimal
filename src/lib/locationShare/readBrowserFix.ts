/**
 * One browser GPS read that always finishes.
 * iPhone Safari can ignore the Geolocation timeout and never call back,
 * especially while watchPosition is active.
 */

export const GPS_READ_TIMEOUT_MS = 8000;
export const GPS_STALE_FIX_MS = 20000;

type GeoLike = {
  getCurrentPosition: (
    success: (pos: GeolocationPosition) => void,
    error?: (err: GeolocationPositionError) => void,
    options?: PositionOptions
  ) => void;
};

export function positionAgeMs(
  pos: { timestamp?: number },
  now = Date.now()
): number {
  const stamp = Number.isFinite(pos.timestamp) ? Number(pos.timestamp) : now;
  return Math.max(0, now - stamp);
}

export function positionIsFresh(
  pos: { timestamp?: number },
  now = Date.now(),
  maxAgeMs = GPS_STALE_FIX_MS
): boolean {
  return positionAgeMs(pos, now) <= maxAgeMs;
}

export function readBrowserFix(
  geo: GeoLike | null | undefined,
  options: {
    enableHighAccuracy: boolean;
    timeoutMs?: number;
    maximumAge?: number;
  }
): Promise<GeolocationPosition | null> {
  if (!geo) return Promise.resolve(null);
  const timeoutMs = options.timeoutMs ?? GPS_READ_TIMEOUT_MS;
  const maximumAge = options.maximumAge ?? 0;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (pos: GeolocationPosition | null) => {
      if (settled) return;
      settled = true;
      resolve(pos);
    };
    const timer = setTimeout(() => finish(null), timeoutMs + 400);
    try {
      geo.getCurrentPosition(
        (pos) => {
          clearTimeout(timer);
          finish(pos);
        },
        () => {
          clearTimeout(timer);
          finish(null);
        },
        {
          enableHighAccuracy: options.enableHighAccuracy,
          maximumAge,
          timeout: timeoutMs,
        }
      );
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });
}
