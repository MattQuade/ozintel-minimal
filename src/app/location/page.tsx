"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LiveTruckMap } from "@/components/LiveTruckMap";
import { liveMapPinMoved } from "@/lib/locationShare/acceptBrowserFix";
import { googleMapsSearchUrl } from "@/lib/locationShare/mapsUrls";
import {
  flushDeviceGps,
  subscribeDeviceGps,
  type DeviceGpsView,
} from "@/lib/locationShare/client";

type LocationFix = {
  lat: number;
  lng: number;
  accuracy: number | null;
  at: string;
};

type ShareView = {
  driverEmail: string;
  driverName: string;
  last: LocationFix | null;
};

type MapPin = {
  lat: number;
  lng: number;
};

function formatSydney(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-AU", {
    timeZone: "Australia/Sydney",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function ageLabel(iso: string, nowMs: number): string {
  const ageMs = nowMs - new Date(iso).getTime();
  if (!Number.isFinite(ageMs) || ageMs < 0) return formatSydney(iso);
  const secs = Math.floor(ageMs / 1000);
  if (secs < 90) return `Coordinates changed ${secs}s ago`;
  return `Coordinates last changed ${Math.floor(secs / 60)} min ago`;
}

function localFix(gps: DeviceGpsView | null): LocationFix | null {
  if (!gps || gps.coarse) return null;
  return {
    lat: gps.lat,
    lng: gps.lng,
    accuracy: gps.accuracy,
    at: new Date(gps.at).toISOString(),
  };
}

function shownFix(
  share: ShareView,
  sharingDriver: string,
  deviceGps: DeviceGpsView | null
): LocationFix | null {
  const phoneFix =
    sharingDriver && share.driverEmail === sharingDriver
      ? localFix(deviceGps)
      : null;
  // Home already shows this phone's GPS. Keep the live map on that same fix.
  return phoneFix ?? share.last;
}

export default function TruckLocationPage() {
  const [watching, setWatching] = useState<ShareView[]>([]);
  const [sharingDriver, setSharingDriver] = useState("");
  const [deviceGps, setDeviceGps] = useState<DeviceGpsView | null>(null);
  const [mapPins, setMapPins] = useState<Record<string, MapPin>>({});
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const watchingJson = useRef("");

  useEffect(() => subscribeDeviceGps(setDeviceGps), []);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      void fetch(`/api/location-share?_=${Date.now()}`, { credentials: "include", cache: "no-store" })
        .then(async (res) => {
          const data = await res.json().catch(() => null);
          if (cancelled) return;
          if (!res.ok || !data?.success) {
            setError(data?.error || "Restore your account to watch truck location.");
            setWatching([]);
            setSharingDriver("");
            watchingJson.current = "";
            setLoaded(true);
            return;
          }
          const watchingShares = Array.isArray(data.watching) ? data.watching : [];
          const mine = data.sharing?.active ? data.sharing : null;
          const shares = [...watchingShares];
          if (
            mine &&
            !shares.some(
              (share: ShareView) => share.driverEmail === mine.driverEmail
            )
          ) {
            shares.push(mine);
          }
          const nextJson = JSON.stringify(shares);
          setError("");
          setSharingDriver(mine?.driverEmail || "");
          if (nextJson !== watchingJson.current) {
            watchingJson.current = nextJson;
            setWatching(shares);
          }
          setLoaded(true);
          if (mine && !mine.last) void flushDeviceGps();
        })
        .catch(() => {
          if (!cancelled) {
            setError("Could not load truck location.");
            setLoaded(true);
          }
        });
    };
    load();
    const timer = window.setInterval(load, 3000);
    const clock = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.clearInterval(clock);
    };
  }, []);

  useEffect(() => {
    setMapPins((previous) => {
      const next = { ...previous };
      let changed = false;
      const active = new Set(watching.map((share) => share.driverEmail));
      for (const email of Object.keys(next)) {
        if (!active.has(email)) {
          delete next[email];
          changed = true;
        }
      }
      for (const share of watching) {
        const shown = shownFix(share, sharingDriver, deviceGps);
        if (!shown) continue;
        const current = next[share.driverEmail] ?? null;
        if (!liveMapPinMoved(current, shown)) continue;
        next[share.driverEmail] = { lat: shown.lat, lng: shown.lng };
        changed = true;
      }
      return changed ? next : previous;
    });
  }, [watching, sharingDriver, deviceGps]);

  const pins = useMemo(
    () =>
      watching.flatMap((share) => {
        const shown = shownFix(share, sharingDriver, deviceGps);
        const pin = mapPins[share.driverEmail] ?? (shown ? { lat: shown.lat, lng: shown.lng } : null);
        if (!pin) return [];
        return [{ id: share.driverEmail, name: share.driverName, lat: pin.lat, lng: pin.lng }];
      }),
    [watching, sharingDriver, deviceGps, mapPins]
  );

  return (
    <div
      style={{
        fontFamily: "system-ui",
        background: "#0f172a",
        color: "white",
        minHeight: "100vh",
        padding: 20,
        textAlign: "center",
      }}
    >
      <h1 style={{ color: "#22d3ee", marginBottom: 8 }}>Truck location</h1>
      <p style={{ color: "#94a3b8", marginTop: 0 }}>
        {watching.length > 1
          ? `${watching.length} phones are sharing with you. Every pin is on this one map.`
          : "This page shows the sharing phone on the map. Stay here to follow that pin."}
      </p>
      <p>
        <a href="/" style={{ color: "#7dd3fc", marginRight: 16 }}>
          Back to OzIntel
        </a>
        <a href="/location/log" style={{ color: "#7dd3fc" }}>
          Trip log
        </a>
      </p>
      {error ? <p style={{ color: "#fca5a5" }}>{error}</p> : null}
      {loaded && !error && watching.length === 0 ? (
        <p style={{ color: "#cbd5e1" }}>Nobody is sharing truck location with you right now.</p>
      ) : null}
      {watching.length > 0 ? (
        <div
          style={{
            margin: "16px auto",
            maxWidth: 420,
            padding: 16,
            borderRadius: 12,
            background: "#1e2937",
            border: "1px solid #334155",
            textAlign: "left",
          }}
        >
          {pins.length > 0 ? (
            <LiveTruckMap pins={pins} height={watching.length > 1 ? 320 : 360} />
          ) : (
            <p style={{ margin: "0 0 12px", color: "#cbd5e1" }}>
              {deviceGps?.coarse && sharingDriver
                ? "This phone has approximate GPS. Waiting for a precise fix."
                : "Waiting for the first GPS fix."}
            </p>
          )}
          {watching.map((share) => {
            const shown = shownFix(share, sharingDriver, deviceGps);
            const pin = mapPins[share.driverEmail] ?? (shown ? { lat: shown.lat, lng: shown.lng } : null);
            return (
              <div
                key={share.driverEmail}
                style={{
                  marginTop: 12,
                  paddingTop: 12,
                  borderTop: "1px solid #334155",
                }}
              >
                <p style={{ margin: "0 0 8px", fontWeight: 700, fontSize: "1.15rem" }}>
                  {share.driverName}
                </p>
                {shown && pin ? (
                  <>
                    <p style={{ margin: "0 0 6px", color: "#86efac", fontWeight: 700 }}>
                      {share.last
                        ? ageLabel(share.last.at, nowMs)
                        : "Phone GPS is in. Showing this fix now"}
                    </p>
                    <p style={{ margin: "0 0 6px", color: "#f8fafc", fontWeight: 700, fontSize: "1.15rem" }}>
                      {shown.lat.toFixed(5)}, {shown.lng.toFixed(5)}
                    </p>
                    <p style={{ margin: "0 0 12px", color: "#94a3b8" }}>
                      {formatSydney(shown.at)} Sydney
                      {shown.accuracy != null && shown.accuracy > 0
                        ? ` · about ${Math.round(shown.accuracy)} m`
                        : ""}
                    </p>
                    <a
                      href={googleMapsSearchUrl(pin.lat, pin.lng)}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: "block",
                        textAlign: "center",
                        padding: "10px",
                        borderRadius: 10,
                        border: "1px solid #475569",
                        color: "#7dd3fc",
                        fontWeight: 600,
                        textDecoration: "none",
                      }}
                    >
                      Drop {share.driverName}&apos;s pin in the Google Maps app
                    </a>
                  </>
                ) : (
                  <p style={{ margin: 0, color: "#cbd5e1" }}>
                    {sharingDriver &&
                    share.driverEmail === sharingDriver &&
                    deviceGps?.coarse
                      ? "This phone has approximate GPS. Waiting for a precise fix."
                      : "Waiting for the first GPS fix."}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
