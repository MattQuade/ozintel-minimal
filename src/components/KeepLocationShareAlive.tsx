"use client";

import { useEffect, useRef } from "react";
import {
  flushDeviceGps,
  startLocationTracking,
  stopLocationTracking,
} from "@/lib/locationShare/client";

/**
 * Opening the live map unloads the home-page GPS watch.
 * If this login is still sharing, keep posting fixes from every OzIntel page.
 */
export default function KeepLocationShareAlive() {
  const trackingOn = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await fetch(`/api/location-share?_=${Date.now()}`, {
          credentials: "include",
          cache: "no-store",
        });
        const data = await res.json().catch(() => null);
        if (cancelled || !res.ok || !data?.success) return;
        if (data.sharing?.active) {
          trackingOn.current = true;
          try {
            await startLocationTracking();
            // Home can already show a phone GPS read while the server still has
            // no stored fix. Keep posting until the live map can see that point.
            if (!data.sharing.last) await flushDeviceGps();
          } catch {
            trackingOn.current = false;
          }
        } else if (trackingOn.current) {
          trackingOn.current = false;
          await stopLocationTracking();
        }
      } catch {
        // The map can still show the last stored pin if this poll fails.
      }
    };

    void load();
    const onShow = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onShow);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 3000);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onShow);
      window.clearInterval(timer);
    };
  }, []);

  return null;
}
