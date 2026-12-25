/**
 * Driver-side location sharing.
 * Native OzIntel Alerts keeps posting after the screen locks.
 * The website keeps posting while OzIntel stays open and the screen stays awake.
 *
 * Chrome on Android can keep returning the first cached GPS point, and an old
 * timestamp on that point made OzIntel throw later readings away. The website
 * then re-sent the first coordinates, so the share time moved and the grid did
 * not. Keep one watch open, accept a reading when the coordinates change, and
 * restart the watch if the coordinates stay still.
 */

import {
  browserFixWorthPosting,
  isCoarseFix,
} from "@/lib/locationShare/acceptBrowserFix";

export type ShareFix = {
  lat: number;
  lng: number;
  accuracy: number | null;
};

export type DeviceGpsView = {
  lat: number;
  lng: number;
  accuracy: number | null;
  at: number;
  stale: boolean;
  coarse: boolean;
};

type NativeSharePlugin = {
  start(options: { pingUrl: string; cookie: string }): Promise<{ started?: boolean }>;
  stop(): Promise<void>;
};

const WATCH_STALE_MS = 12000;
const GPS_WARN_MS = 20000;
const CHECK_MS = 8000;
const COARSE_RETRY_MS = 3000;

let webWatchId: number | null = null;
let nativeWatchId: string | null = null;
let checkTimer: number | null = null;
let lastWebFix: ShareFix | null = null;
let lastPostedFix: ShareFix | null = null;
let lastGpsAt = 0;
let lastPostedAt = 0;
let lastPreciseAt = 0;
let lastCoarseRetryAt = 0;
let wakeLock: { release: () => Promise<void> } | null = null;
let tracking = false;
let nativeGeo = false;
let visibilityBound = false;
let posting = false;
let pendingFix: ShareFix | null = null;
let postStartedAt = 0;
let nativeWatchStarting = false;
const gpsListeners = new Set<(view: DeviceGpsView | null) => void>();

function cookieHeader(): string {
  if (typeof document === "undefined") return "";
  return document.cookie || "";
}

function pingUrl(): string {
  return `${window.location.origin}/api/location-share/ping`;
}

function withTimeout<T>(work: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    work,
    new Promise<T>((resolve) => {
      window.setTimeout(() => resolve(fallback), ms);
    }),
  ]);
}

async function nativePlugin(): Promise<NativeSharePlugin | null> {
  try {
    return await withTimeout(
      import("@capacitor/core").then(({ Capacitor, registerPlugin }) => {
        if (!Capacitor.isNativePlatform()) return null;
        return registerPlugin<NativeSharePlugin>("OzintelLocationShare");
      }),
      10000,
      null
    );
  } catch {
    return null;
  }
}

export async function isNativeLocationShare(): Promise<boolean> {
  return Boolean(await nativePlugin());
}

function currentDeviceGps(): DeviceGpsView | null {
  if (!lastWebFix || !lastGpsAt) return null;
  return {
    lat: lastWebFix.lat,
    lng: lastWebFix.lng,
    accuracy: lastWebFix.accuracy,
    at: lastGpsAt,
    stale: Date.now() - lastGpsAt >= GPS_WARN_MS,
    coarse: isCoarseFix(lastWebFix.accuracy),
  };
}

function notifyGps() {
  const view = currentDeviceGps();
  for (const listener of gpsListeners) listener(view);
}

export function subscribeDeviceGps(
  listener: (view: DeviceGpsView | null) => void
): () => void {
  gpsListeners.add(listener);
  listener(currentDeviceGps());
  return () => {
    gpsListeners.delete(listener);
  };
}

async function postFix(fix: ShareFix): Promise<boolean> {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = window.setTimeout(() => controller?.abort(), 8000);
  try {
    const res = await Promise.race([
      fetch("/api/location-share/ping", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        credentials: "include",
        cache: "no-store",
        body: JSON.stringify(fix),
        signal: controller?.signal,
      }),
      new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error("GPS ping timed out")), 8000);
      }),
    ]);
    if (res.status === 409) return false;
    return res.ok;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

function postingStuck() {
  return posting && postStartedAt > 0 && Date.now() - postStartedAt >= 10000;
}

function queueOrPost(next: ShareFix) {
  if (posting && !postingStuck()) {
    pendingFix = next;
    return;
  }
  posting = true;
  postStartedAt = Date.now();
  void postFix(next)
    .then((ok) => {
      if (!ok) return;
      lastPostedAt = Date.now();
      lastPostedFix = next;
    })
    .finally(() => {
      posting = false;
      postStartedAt = 0;
      const queued = pendingFix;
      pendingFix = null;
      if (!queued || !tracking) return;
      considerFix({
        coords: {
          latitude: queued.lat,
          longitude: queued.lng,
          accuracy: queued.accuracy ?? Number.NaN,
        },
      });
    });
}

/** Post the phone's current precise GPS, even if the first ping never landed. */
export async function flushDeviceGps(): Promise<boolean> {
  if (!lastWebFix || isCoarseFix(lastWebFix.accuracy)) return false;
  if (posting && !postingStuck()) {
    pendingFix = lastWebFix;
    return false;
  }
  posting = true;
  postStartedAt = Date.now();
  try {
    const ok = await postFix(lastWebFix);
    if (!ok) return false;
    lastPostedAt = Date.now();
    lastPostedFix = lastWebFix;
    return true;
  } finally {
    posting = false;
    postStartedAt = 0;
    const queued = pendingFix;
    pendingFix = null;
    if (queued && tracking) queueOrPost(queued);
  }
}

function gpsIsStale() {
  return !lastGpsAt || Date.now() - lastGpsAt >= WATCH_STALE_MS;
}

function preciseGpsMissing() {
  return !lastPreciseAt || Date.now() - lastPreciseAt >= WATCH_STALE_MS;
}

function requestPreciseAgain() {
  if (!tracking) return;
  const now = Date.now();
  if (now - lastCoarseRetryAt < COARSE_RETRY_MS) return;
  lastCoarseRetryAt = now;
  // Keep the open watch. Restarting it every few seconds can stop GPS locking.
  if (nativeGeo && nativeWatchId == null && !nativeWatchStarting) {
    void startNativeGeoWatch();
    return;
  }
  if (!nativeGeo && webWatchId == null) startWatch();
  pollHighAccuracyFix();
}

function onVisible() {
  if (!tracking || document.visibilityState !== "visible") return;
  if (webWatchId == null || gpsIsStale()) startWatch();
  void keepScreenAwake();
}

function bindVisibility() {
  if (visibilityBound || typeof document === "undefined") return;
  visibilityBound = true;
  document.addEventListener("visibilitychange", onVisible);
}

async function keepScreenAwake() {
  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock) return;
    wakeLock = await nav.wakeLock.request("screen");
  } catch {
    wakeLock = null;
  }
}

async function releaseScreen() {
  if (!wakeLock) return;
  try {
    await wakeLock.release();
  } catch {
    // Already released.
  }
  wakeLock = null;
}

function clearWebWatch() {
  if (webWatchId != null && typeof navigator !== "undefined" && navigator.geolocation) {
    navigator.geolocation.clearWatch(webWatchId);
  }
  webWatchId = null;
}

function clearNativeWatch() {
  const id = nativeWatchId;
  nativeWatchId = null;
  if (!id) return;
  void import("@capacitor/geolocation")
    .then(({ Geolocation }) => Geolocation.clearWatch({ id }))
    .catch(() => {
      // Watch is already gone.
    });
}

function stopWebTracking() {
  tracking = false;
  clearWebWatch();
  clearNativeWatch();
  if (checkTimer != null) window.clearInterval(checkTimer);
  checkTimer = null;
  lastWebFix = null;
  lastPostedFix = null;
  lastGpsAt = 0;
  lastPostedAt = 0;
  lastPreciseAt = 0;
  lastCoarseRetryAt = 0;
  nativeGeo = false;
  posting = false;
  postStartedAt = 0;
  nativeWatchStarting = false;
  pendingFix = null;
  notifyGps();
  void releaseScreen();
}

function considerFix(pos: {
  coords: { latitude: number; longitude: number; accuracy: number };
}) {
  const next: ShareFix = {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
  };
  const now = Date.now();
  // Every reading counts as GPS still alive, even if the truck has not moved 3 m.
  lastGpsAt = now;
  lastWebFix = next;
  notifyGps();
  // Approximate Android location stays on a 2 km grid, so the truck looks frozen.
  // Keep asking for precise GPS and do not treat that coarse point as a truck fix.
  if (isCoarseFix(next.accuracy)) {
    requestPreciseAgain();
    return;
  }
  lastPreciseAt = now;
  if (!browserFixWorthPosting(lastPostedFix, next, lastPostedAt, now)) return;
  queueOrPost(next);
}

function pollHighAccuracyFix() {
  if (!tracking) return;
  // On the phone app, the WebView GPS often returns one cached coarse point.
  // Keep asking the native precise reader instead of mixing that in.
  if (nativeGeo) {
    void readNativeFix(true, 8000, 0).then((pos) => {
      if (tracking && pos) considerFix(pos);
    });
    return;
  }
  if (typeof navigator !== "undefined" && navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!tracking) return;
        considerFix(pos);
      },
      () => {
        // The watch or the next poll can still produce a fix.
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 8000 }
    );
  }
  void readNativeFix(true, 8000, 0).then((pos) => {
    if (tracking && pos) considerFix(pos);
  });
}

function startWatch() {
  if (typeof navigator === "undefined" || !navigator.geolocation) return;
  clearWebWatch();
  webWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      if (!tracking) return;
      considerFix(pos);
    },
    () => {
      webWatchId = null;
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 }
  );
}

function startWebTracking() {
  stopWebTracking();
  tracking = true;
  bindVisibility();
  void keepScreenAwake();
  startWatch();
  checkTimer = window.setInterval(() => {
    if (!tracking) return;
    if (document.visibilityState !== "visible") return;
    if (webWatchId == null || gpsIsStale()) startWatch();
    if (preciseGpsMissing()) requestPreciseAgain();
    pollHighAccuracyFix();
    void keepScreenAwake();
  }, CHECK_MS);
}

async function startNativeTracking(plugin: NativeSharePlugin): Promise<void> {
  const started = plugin.start({ pingUrl: pingUrl(), cookie: cookieHeader() });
  const timeout = new Promise<never>((_, reject) => {
    window.setTimeout(() => {
      reject(new Error("The phone did not start location sharing. Allow location, then tap Start sharing again."));
    }, 45000);
  });
  await Promise.race([started, timeout]);
}

async function readNativeFix(
  highAccuracy: boolean,
  timeoutMs: number,
  maximumAge: number
): Promise<{ coords: { latitude: number; longitude: number; accuracy: number } } | null> {
  try {
    const native = await nativePlugin();
    if (!native) return null;
    const Geolocation = await withTimeout(
      import("@capacitor/geolocation").then((mod) => mod.Geolocation),
      4000,
      null
    );
    if (!Geolocation) return null;
    return await withTimeout(
      Geolocation.getCurrentPosition({
        enableHighAccuracy: highAccuracy,
        timeout: timeoutMs,
        maximumAge,
      }),
      timeoutMs + 500,
      null
    );
  } catch {
    return null;
  }
}

async function startNativeGeoWatch(): Promise<void> {
  if (nativeWatchStarting) return;
  nativeWatchStarting = true;
  tracking = true;
  bindVisibility();
  try {
    const Geolocation = await withTimeout(
      import("@capacitor/geolocation").then((mod) => mod.Geolocation),
      10000,
      null
    );
    if (!tracking || !Geolocation) return;
    nativeGeo = true;
    try {
      const permission = await withTimeout(Geolocation.requestPermissions(), 8000, {
        location: "prompt",
        coarseLocation: "prompt",
      });
      if (permission.location !== "granted") {
        throw new Error(
          "Precise location is required. In Android settings, set OzIntel Alerts location to Precise, then tap Start sharing again."
        );
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes("Precise location")) throw err;
      // Safe Arrival already proved this phone can read GPS after permission.
    }
    const first = await readNativeFix(true, 8000, 0);
    if (tracking && first) considerFix(first);
    if (!tracking) return;
    clearNativeWatch();
    // Native watchPosition returns a callback id. Do not wait on the first fix.
    const watchId = await withTimeout(
      Geolocation.watchPosition(
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
        (pos) => {
          if (!tracking || !pos) return;
          considerFix(pos);
        }
      ).then((id) => String(id || "")),
      15000,
      ""
    );
    if (watchId) nativeWatchId = watchId;
    if (checkTimer != null) window.clearInterval(checkTimer);
    checkTimer = window.setInterval(() => {
      if (!tracking) return;
      if (preciseGpsMissing()) requestPreciseAgain();
      pollHighAccuracyFix();
    }, CHECK_MS);
  } catch (err) {
    if (err instanceof Error && err.message.includes("Precise location")) throw err;
    // The native service can still post a fix if the open-app watch fails.
  } finally {
    nativeWatchStarting = false;
  }
}

let startInFlight: Promise<{ native: boolean }> | null = null;

export async function startLocationTracking(): Promise<{ native: boolean }> {
  if (startInFlight) return startInFlight;
  startInFlight = (async () => {
    const plugin = await nativePlugin();
    if (tracking) return { native: Boolean(plugin) };
    if (plugin) {
      stopWebTracking();
      tracking = true;
      try {
        // Wait for the native start so a missing Precise permission can be shown.
        await startNativeTracking(plugin);
      } catch (err) {
        tracking = false;
        throw err;
      }
      void startNativeGeoWatch();
      return { native: true };
    }
    startWebTracking();
    return { native: false };
  })().finally(() => {
    startInFlight = null;
  });
  return startInFlight;
}

export async function stopLocationTracking(): Promise<void> {
  if (startInFlight) {
    try {
      await startInFlight;
    } catch {
      // Start already failed; still clear any leftover watch.
    }
  }
  stopWebTracking();
  const plugin = await nativePlugin();
  if (!plugin) return;
  try {
    await plugin.stop();
  } catch {
    // Sharing is already off on the server.
  }
}
