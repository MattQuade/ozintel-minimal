"use client";

import { isPreciseFix, type GpsFix } from "@/lib/phoneTracking/geo";

type FixHandler = (fix: GpsFix) => void;
type StatusHandler = (status: string) => void;

type NativeTrackingPlugin = {
  start(options: { pingUrl: string; token: string }): Promise<{ started?: boolean }>;
  stop(): Promise<void>;
};

let watchId: string | number | null = null;
let pollTimer: number | null = null;
let nativeWatch = false;
let nativeService = false;

function toFix(pos: {
  coords: { latitude: number; longitude: number; accuracy: number };
  timestamp: number;
}): GpsFix {
  return {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
    at: pos.timestamp || Date.now(),
  };
}

async function nativePlugin(): Promise<NativeTrackingPlugin | null> {
  try {
    const { Capacitor, registerPlugin } = await import("@capacitor/core");
    if (!Capacitor.isNativePlatform()) return null;
    return registerPlugin<NativeTrackingPlugin>("OzintelPhoneTracking");
  } catch {
    return null;
  }
}

export async function isNativePhoneTracking(): Promise<boolean> {
  return Boolean(await nativePlugin());
}

async function readNativeOnce(): Promise<GpsFix | null> {
  const { Geolocation } = await import("@capacitor/geolocation");
  const pos = await Geolocation.getCurrentPosition({
    enableHighAccuracy: true,
    timeout: 12000,
    maximumAge: 0,
  });
  return toFix(pos);
}

function readBrowserOnce(): Promise<GpsFix | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(toFix(pos)),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  });
}

export async function startPreciseGps(
  onFix: FixHandler,
  onStatus: StatusHandler,
  token?: string
): Promise<void> {
  const nativeToken =
    token ||
    (typeof sessionStorage !== "undefined"
      ? sessionStorage.getItem("ozintel_tracking_token") || ""
      : "");
  await stopPreciseGps();

  const consider = (fix: GpsFix | null) => {
    if (!fix) return;
    if (!isPreciseFix(fix)) {
      onStatus(
        "Waiting for precise GPS. On Android, set Location to Precise for this app or browser."
      );
      return;
    }
    onFix(fix);
  };

  const plugin = await nativePlugin();
  if (plugin) {
    if (!nativeToken) {
      throw new Error("Tracking token is required in the Android app.");
    }
    await plugin.start({
      pingUrl: `${window.location.origin}/api/phone-tracking/ping`,
      token: nativeToken,
    });
    try {
      sessionStorage.setItem("ozintel_tracking_token", nativeToken);
    } catch {
      // Private mode can block sessionStorage.
    }
    nativeService = true;
    onStatus("Sharing. This Android app keeps tracking after the screen locks.");
    return;
  }

  const native = await (async () => {
    try {
      const { Capacitor } = await import("@capacitor/core");
      return Capacitor.isNativePlatform();
    } catch {
      return false;
    }
  })();

  if (native) {
    const { Geolocation } = await import("@capacitor/geolocation");
    const permission = await Geolocation.requestPermissions();
    if (permission.location !== "granted") {
      onStatus("Allow precise location, then tap Start sharing again.");
      throw new Error("Precise location permission is required.");
    }
    nativeWatch = true;
    watchId = await Geolocation.watchPosition(
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      (pos, err) => {
        if (err || !pos) return;
        consider(toFix(pos));
      }
    );
  } else if (navigator.geolocation) {
    watchId = navigator.geolocation.watchPosition(
      (pos) => consider(toFix(pos)),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          onStatus("Allow precise location, then tap Start sharing again.");
        } else {
          onStatus("Waiting for precise GPS. Tap Start sharing to try again.");
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  } else {
    throw new Error("This phone cannot read GPS.");
  }

  const poll = async () => {
    try {
      const fix = native ? await readNativeOnce() : await readBrowserOnce();
      consider(fix);
    } catch {
      // Watch still running.
    }
  };
  void poll();
  pollTimer = window.setInterval(() => {
    void poll();
  }, 4000);
}

export async function stopPreciseGps(): Promise<void> {
  if (nativeService) {
    nativeService = false;
    const plugin = await nativePlugin();
    if (plugin) {
      try {
        await plugin.stop();
      } catch {
        // Already stopped.
      }
    }
    try {
      sessionStorage.removeItem("ozintel_tracking_token");
    } catch {
      // Already cleared.
    }
  }
  if (pollTimer != null) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }
  if (watchId == null) return;
  const id = watchId;
  watchId = null;
  if (nativeWatch) {
    nativeWatch = false;
    try {
      const { Geolocation } = await import("@capacitor/geolocation");
      await Geolocation.clearWatch({ id: String(id) });
    } catch {
      // Already stopped.
    }
    return;
  }
  if (typeof navigator !== "undefined" && navigator.geolocation) {
    navigator.geolocation.clearWatch(Number(id));
  }
}
