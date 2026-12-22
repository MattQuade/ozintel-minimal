/**
 * Driver-side location sharing.
 * Native OzIntel Alerts keeps posting after the screen locks.
 * The website keeps posting while OzIntel stays open and the screen stays awake.
 */

export type ShareFix = {
  lat: number;
  lng: number;
  accuracy: number | null;
};

type NativeSharePlugin = {
  start(options: { pingUrl: string; cookie: string }): Promise<{ started?: boolean }>;
  stop(): Promise<void>;
};

const PING_MS = 8000;

let webWatchId: number | null = null;
let webTimer: number | null = null;
let lastWebFix: ShareFix | null = null;
let wakeLock: { release: () => Promise<void> } | null = null;
let tracking = false;
let visibilityBound = false;
let fixGeneration = 0;
let readId = 0;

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

function remember(pos: GeolocationPosition) {
  fixGeneration += 1;
  lastWebFix = {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
  };
  void postFix(lastWebFix);
}

function readFreshFix() {
  if (typeof navigator === "undefined" || !navigator.geolocation) return;
  const id = ++readId;
  const startedGeneration = fixGeneration;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      // Ignore a slow GPS read if a newer watch fix already arrived.
      if (!tracking || id !== readId || fixGeneration !== startedGeneration) return;
      remember(pos);
    },
    () => {
      // A later tick may start before this read times out. Still refresh the
      // viewer clock unless a newer GPS fix already arrived.
      if (!tracking || fixGeneration !== startedGeneration) return;
      if (lastWebFix) void postFix(lastWebFix);
    },
    {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 5000,
    }
  );
}

function onVisible() {
  if (!tracking || document.visibilityState !== "visible") return;
  if (webWatchId == null) startWatch();
  readFreshFix();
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

function stopWebTracking() {
  tracking = false;
  if (webWatchId != null && typeof navigator !== "undefined" && navigator.geolocation) {
    navigator.geolocation.clearWatch(webWatchId);
  }
  webWatchId = null;
  if (webTimer != null) window.clearInterval(webTimer);
  webTimer = null;
  lastWebFix = null;
  void releaseScreen();
}

function startWatch() {
  if (typeof navigator === "undefined" || !navigator.geolocation) return;
  if (webWatchId != null) {
    navigator.geolocation.clearWatch(webWatchId);
    webWatchId = null;
  }
  webWatchId = navigator.geolocation.watchPosition(
    remember,
    () => {
      // iPhone Safari can drop a watch after one fix. The timer asks again.
      webWatchId = null;
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
  );
}

function startWebTracking() {
  stopWebTracking();
  tracking = true;
  bindVisibility();
  void keepScreenAwake();
  startWatch();
  readFreshFix();
  webTimer = window.setInterval(() => {
    if (!tracking) return;
    if (document.visibilityState !== "visible") return;
    if (webWatchId == null) startWatch();
    // Refresh the viewer clock even if this GPS read is slow.
    if (lastWebFix) void postFix(lastWebFix);
    readFreshFix();
    void keepScreenAwake();
  }, PING_MS);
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
