/**
 * Driver-side location sharing.
 * Native OzIntel Alerts keeps posting after the screen locks.
 * The website can share only while this page stays open.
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

const PING_MS = 10000;

let webWatchId: number | null = null;
let webTimer: number | null = null;
let lastWebFix: ShareFix | null = null;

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

function stopWebTracking() {
  if (webWatchId != null && typeof navigator !== "undefined" && navigator.geolocation) {
    navigator.geolocation.clearWatch(webWatchId);
  }
  webWatchId = null;
  if (webTimer != null) window.clearInterval(webTimer);
  webTimer = null;
  lastWebFix = null;
}

function startWebTracking() {
  stopWebTracking();
  if (typeof navigator === "undefined" || !navigator.geolocation) return;
  webWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      lastWebFix = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
      };
      void postFix(lastWebFix);
    },
    () => undefined,
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
  );
  webTimer = window.setInterval(() => {
    if (lastWebFix) void postFix(lastWebFix);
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
