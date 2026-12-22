/**
 * Driver-side location sharing.
 * Native OzIntel Alerts keeps posting after the screen locks.
 * The website keeps posting while OzIntel stays open and the screen stays awake.
 *
 * iPhone Safari often delivers one watchPosition fix, then goes quiet.
 * An active watch can also block getCurrentPosition so later reads never return.
 * The website therefore asks for a fresh fix on a timer, and always finishes
 * that read even if Safari never calls back.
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

const PING_MS = 7000;
const GPS_WARN_MS = 20000;
const COARSE_TIMEOUT_MS = 6000;

let loopTimer: number | null = null;
let lastWebFix: ShareFix | null = null;
let lastGpsAt = 0;
let wakeLock: { release: () => Promise<void> } | null = null;
let tracking = false;
let visibilityBound = false;
let loopRunning = false;
let readGeneration = 0;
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

function onVisible() {
  if (!tracking || document.visibilityState !== "visible") return;
  void keepScreenAwake();
  void runGpsLoop();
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

function stopWebTracking() {
  tracking = false;
  readGeneration += 1;
  loopRunning = false;
  if (loopTimer != null) window.clearTimeout(loopTimer);
  loopTimer = null;
  lastWebFix = null;
  lastGpsAt = 0;
  notifyGps();
  void releaseScreen();
}

async function readFreshFix(generation: number): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return false;

  const precise = await readBrowserFix(navigator.geolocation, {
    enableHighAccuracy: true,
    timeoutMs: GPS_READ_TIMEOUT_MS,
    maximumAge: 0,
  });
  if (!tracking || generation !== readGeneration) return false;
  if (precise && remember(precise, !lastWebFix)) return true;

  const coarse = await readBrowserFix(navigator.geolocation, {
    enableHighAccuracy: false,
    timeoutMs: COARSE_TIMEOUT_MS,
    maximumAge: 0,
  });
  if (!tracking || generation !== readGeneration) return false;
  if (coarse && remember(coarse, !lastWebFix)) return true;
  return false;
}

async function runGpsLoop() {
  if (!tracking || loopRunning) return;
  if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
  loopRunning = true;
  const generation = readGeneration;
  try {
    const gotFix = await readFreshFix(generation);
    if (!tracking || generation !== readGeneration) return;
    if (!gotFix && lastWebFix) {
      notifyGps();
      void postFix(lastWebFix);
    }
    void keepScreenAwake();
  } finally {
    if (generation === readGeneration) {
      loopRunning = false;
      if (tracking) {
        if (loopTimer != null) window.clearTimeout(loopTimer);
        loopTimer = window.setTimeout(() => {
          loopTimer = null;
          void runGpsLoop();
        }, PING_MS);
      }
    }
  }
}

function startWebTracking() {
  stopWebTracking();
  tracking = true;
  bindVisibility();
  void keepScreenAwake();
  void runGpsLoop();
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
