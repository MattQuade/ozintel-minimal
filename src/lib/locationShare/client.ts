/**
 * Driver-side location sharing.
 * Native OzIntel Alerts keeps posting after the screen locks.
 * The website keeps posting while OzIntel stays open and the screen stays awake.
 *
 * iPhone Safari often returns the first cached point if getCurrentPosition is
 * called over and over. Live sharing therefore keeps one watchPosition running
 * and only restarts that watch if it goes quiet.
 */

import {
  GPS_READ_TIMEOUT_MS,
  positionIsFresh,
  readBrowserFix,
} from "@/lib/locationShare/readBrowserFix";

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
};

type NativeSharePlugin = {
  start(options: { pingUrl: string; cookie: string }): Promise<{ started?: boolean }>;
  stop(): Promise<void>;
};

const HEARTBEAT_MS = 8000;
const WATCH_STALE_MS = 12000;
const GPS_WARN_MS = 20000;

let webWatchId: number | null = null;
let heartbeatTimer: number | null = null;
let lastWebFix: ShareFix | null = null;
let lastGpsAt = 0;
let wakeLock: { release: () => Promise<void> } | null = null;
let tracking = false;
let visibilityBound = false;
const gpsListeners = new Set<(view: DeviceGpsView | null) => void>();

function cookieHeader(): string {
  if (typeof document === "undefined") return "";
  return document.cookie || "";
}

function pingUrl(): string {
  return `${window.location.origin}/api/location-share/ping`;
}

async function nativePlugin(): Promise<NativeSharePlugin | null> {
  try {
    const { Capacitor, registerPlugin } = await import("@capacitor/core");
    if (!Capacitor.isNativePlatform()) return null;
    return registerPlugin<NativeSharePlugin>("OzintelLocationShare");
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
  const res = await fetch("/api/location-share/ping", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    credentials: "include",
    body: JSON.stringify(fix),
  });
  if (res.status === 409) return false;
  return res.ok;
}

function remember(pos: GeolocationPosition, allowStale: boolean) {
  if (!allowStale && !positionIsFresh(pos)) return false;
  lastGpsAt = Date.now();
  lastWebFix = {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
  };
  notifyGps();
  void postFix(lastWebFix);
  return true;
}

function gpsIsStale() {
  return !lastGpsAt || Date.now() - lastGpsAt >= WATCH_STALE_MS;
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

function stopWebTracking() {
  tracking = false;
  clearWebWatch();
  if (heartbeatTimer != null) window.clearInterval(heartbeatTimer);
  heartbeatTimer = null;
  lastWebFix = null;
  lastGpsAt = 0;
  notifyGps();
  void releaseScreen();
}

function startWatch() {
  if (typeof navigator === "undefined" || !navigator.geolocation) return;
  clearWebWatch();
  webWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      if (!tracking) return;
      remember(pos, !lastWebFix);
    },
    () => {
      webWatchId = null;
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
  );
}

async function readFirstFix() {
  if (lastWebFix || typeof navigator === "undefined" || !navigator.geolocation) return;
  const precise = await readBrowserFix(navigator.geolocation, {
    enableHighAccuracy: true,
    timeoutMs: GPS_READ_TIMEOUT_MS,
    maximumAge: 0,
  });
  if (!tracking || lastWebFix) return;
  if (precise && remember(precise, true)) return;

  const coarse = await readBrowserFix(navigator.geolocation, {
    enableHighAccuracy: false,
    timeoutMs: 6000,
    maximumAge: 0,
  });
  if (!tracking || lastWebFix) return;
  if (coarse) remember(coarse, true);
}

function startWebTracking() {
  stopWebTracking();
  tracking = true;
  bindVisibility();
  void keepScreenAwake();
  startWatch();
  void readFirstFix();
  heartbeatTimer = window.setInterval(() => {
    if (!tracking) return;
    if (document.visibilityState !== "visible") return;
    if (webWatchId == null || gpsIsStale()) startWatch();
    if (lastWebFix) void postFix(lastWebFix);
    void keepScreenAwake();
  }, HEARTBEAT_MS);
}

export async function startLocationTracking(): Promise<{ native: boolean }> {
  const plugin = await nativePlugin();
  if (plugin) {
    stopWebTracking();
    await plugin.start({ pingUrl: pingUrl(), cookie: cookieHeader() });
    return { native: true };
  }
  startWebTracking();
  return { native: false };
}

export async function stopLocationTracking(): Promise<void> {
  stopWebTracking();
  const plugin = await nativePlugin();
  if (!plugin) return;
  try {
    await plugin.stop();
  } catch {
    // Sharing is already off on the server.
  }
}
