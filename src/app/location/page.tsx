"use client";

import { useEffect, useState } from "react";
import { googleMapsEmbedUrl, googleMapsSearchUrl } from "@/lib/locationShare/mapsUrls";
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

export default function TruckLocationPage() {
  const [watching, setWatching] = useState<ShareView[]>([]);
  const [sharingDriver, setSharingDriver] = useState("");
  const [deviceGps, setDeviceGps] = useState<DeviceGpsView | null>(null);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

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
          setError("");
          setSharingDriver(mine?.driverEmail || "");
          setWatching(shares);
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
    const timer = window.setInterval(load, 2000);
    const clock = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.clearInterval(clock);
    };
  }, []);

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
          ? `${watching.length} phones are sharing with you. Stay here to follow each pin.`
          : "This page shows the sharing phone on Google Maps. Stay here to follow that pin."}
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
      {watching.map((share) => {
        const phoneFix =
          sharingDriver && share.driverEmail === sharingDriver
            ? localFix(deviceGps)
            : null;
        const shown = share.last ?? phoneFix;
        return (
        <div
          key={share.driverEmail}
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
          <p style={{ margin: "0 0 8px", fontWeight: 700, fontSize: "1.15rem" }}>
            {share.driverName}
          </p>
          {shown ? (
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
              <iframe
                key={`${shown.lat},${shown.lng},${shown.at}`}
                title={`${share.driverName} truck location`}
                src={googleMapsEmbedUrl(shown.lat, shown.lng)}
                style={{
                  width: "100%",
                  height: watching.length > 1 ? 240 : 360,
                  border: 0,
                  borderRadius: 10,
                  marginBottom: 12,
                  background: "#0f172a",
                }}
              />
              <p style={{ margin: "0 0 12px", color: "#e2e8f0", fontSize: "0.9rem", lineHeight: 1.4 }}>
                Stay on this page and follow the red pin. That pin is {share.driverName}&apos;s
                phone. The Google Maps app always shows this phone&apos;s car icon.
              </p>
              <a
                href={googleMapsSearchUrl(shown.lat, shown.lng)}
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
            <p style={{ margin: 0, color: "#cbd5e1" }}>Waiting for the first GPS fix.</p>
          )}
        </div>
        );
      })}
    </div>
  );
}
