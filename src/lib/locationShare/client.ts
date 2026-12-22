/**
 * Driver-side location sharing.
 * Native OzIntel Alerts keeps posting after the screen locks.
 * The website keeps posting while OzIntel stays open and the screen stays awake.
 *
 * iPhone Safari gives a website the first GPS point, then keeps returning that
 * cached point. A long watch and repeated getCurrentPosition both stay frozen.
 * Each website sample therefore starts a new watch, ignores the instant cached
 * callback, and posts only when the coordinates actually change.
 */

import {
  browserFixMoved,
  isCachedBrowserCallback,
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
};

type NativeSharePlugin = {
  start(options: { pingUrl: string; cookie: string }): Promise<{ started?: boolean }>;
  stop(): Promise<void>;
};

const SAMPLE_TIMEOUT_MS = 10000;
const SAMPLE_GAP_MS = 1500;
const GPS_WARN_MS = 20000;
const WAKE_MS = 8000;

let sampleTimer: number | null = null;
let wakeTimer: number | null = null;
let activeWatchId: number | null = null;
let lastWebFix: ShareFix | null = null;
let lastGpsAt = 0;
let wakeLock: { release: () => Promise<void> } | null = null;
let tracking = false;
let sampling = false;
let trackGen = 0;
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    sampleTimer = window.setTimeout(() => {
      sampleTimer = null;
      resolve();
    }, ms);
  });
}

function onVisible() {
  if (!tracking || document.visibilityState !== "visible") return;
  void keepScreenAwake();
  void runSampleLoop();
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

function clearActiveWatch() {
  if (activeWatchId != null && typeof navigator !== "undefined" && navigator.geolocation) {
    navigator.geolocation.clearWatch(activeWatchId);
  }
  activeWatchId = null;
}

function stopWebTracking() {
  tracking = false;
  trackGen += 1;
  sampling = false;
  clearActiveWatch();
  if (sampleTimer != null) window.clearTimeout(sampleTimer);
  sampleTimer = null;
  if (wakeTimer != null) window.clearInterval(wakeTimer);
  wakeTimer = null;
  lastWebFix = null;
  lastGpsAt = 0;
  notifyGps();
  void releaseScreen();
}

function readWatchSample(gen: number): Promise<GeolocationPosition | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null);
      return;
    }
    const started = Date.now();
    let settled = false;
    const finish = (pos: GeolocationPosition | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      clearActiveWatch();
      resolve(pos);
    };
    const timer = window.setTimeout(() => finish(null), SAMPLE_TIMEOUT_MS);
    clearActiveWatch();
    activeWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!tracking || gen !== trackGen) {
          finish(null);
          return;
        }
        const next = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        if (isCachedBrowserCallback(lastWebFix, next, Date.now() - started)) return;
        finish(pos);
      },
      () => finish(null),
      { enableHighAccuracy: true, maximumAge: 0, timeout: SAMPLE_TIMEOUT_MS }
    );
  });
}

function considerSample(pos: GeolocationPosition) {
  const next: ShareFix = {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
  };
  if (!browserFixMoved(lastWebFix, next)) {
    notifyGps();
    return;
  }
  lastGpsAt = Date.now();
  lastWebFix = next;
  notifyGps();
  void postFix(next);
}

async function runSampleLoop() {
  if (!tracking || sampling) return;
  sampling = true;
  const gen = trackGen;
  try {
    while (tracking && gen === trackGen) {
      if (document.visibilityState !== "visible") {
        await sleep(1000);
        continue;
      }
      const pos = await readWatchSample(gen);
      if (!tracking || gen !== trackGen) break;
      if (pos) considerSample(pos);
      else notifyGps();
      await sleep(SAMPLE_GAP_MS);
    }
  } finally {
    if (gen === trackGen) sampling = false;
  }
}

function startWebTracking() {
  stopWebTracking();
  tracking = true;
  bindVisibility();
  void keepScreenAwake();
  wakeTimer = window.setInterval(() => {
    if (!tracking) return;
    if (document.visibilityState !== "visible") return;
    void keepScreenAwake();
  }, WAKE_MS);
  void runSampleLoop();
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
