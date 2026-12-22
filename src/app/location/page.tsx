"use client";

import { useEffect, useState } from "react";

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

function ageLabel(iso: string): string {
  const ageMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ageMs) || ageMs < 0) return formatSydney(iso);
  const secs = Math.floor(ageMs / 1000);
  if (secs < 90) return `Updated ${secs}s ago`;
  return `Last seen ${Math.floor(secs / 60)} min ago`;
}

function googleMapsPin(fix: LocationFix): string {
  return `https://maps.google.com/?q=${fix.lat},${fix.lng}&z=18`;
}

function googleMapsEmbed(fix: LocationFix): string {
  return `https://maps.google.com/maps?q=${fix.lat},${fix.lng}&z=16&output=embed`;
}

export default function TruckLocationPage() {
  const [watching, setWatching] = useState<ShareView[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      void fetch("/api/location-share", { credentials: "include", cache: "no-store" })
        .then(async (res) => {
          const data = await res.json().catch(() => null);
          if (cancelled) return;
          if (!res.ok || !data?.success) {
            setError(data?.error || "Restore your account to watch truck location.");
            setWatching([]);
            setLoaded(true);
            return;
          }
          setError("");
          setWatching(Array.isArray(data.watching) ? data.watching : []);
          setLoaded(true);
        })
        .catch(() => {
          if (!cancelled) {
            setError("Could not load truck location.");
            setLoaded(true);
          }
        });
    };
    load();
    const timer = window.setInterval(load, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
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
        This page shows the sharing phone on Google Maps. It does not use your own GPS.
      </p>
      <p>
        <a href="/" style={{ color: "#7dd3fc" }}>
          Back to OzIntel
        </a>
      </p>
      {error ? <p style={{ color: "#fca5a5" }}>{error}</p> : null}
      {loaded && !error && watching.length === 0 ? (
        <p style={{ color: "#cbd5e1" }}>Nobody is sharing truck location with you right now.</p>
      ) : null}
      {watching.map((share) => (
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
          {share.last ? (
            <>
              <p style={{ margin: "0 0 6px", color: "#86efac", fontWeight: 700 }}>
                {ageLabel(share.last.at)}
              </p>
              <p style={{ margin: "0 0 6px", color: "#cbd5e1" }}>
                {share.last.lat.toFixed(5)}, {share.last.lng.toFixed(5)}
              </p>
              <p style={{ margin: "0 0 12px", color: "#94a3b8" }}>
                {formatSydney(share.last.at)} Sydney
                {share.last.accuracy != null && share.last.accuracy > 0
                  ? ` · about ${Math.round(share.last.accuracy)} m`
                  : ""}
              </p>
              <iframe
                title={`${share.driverName} truck location`}
                src={googleMapsEmbed(share.last)}
                style={{
                  width: "100%",
                  height: 280,
                  border: 0,
                  borderRadius: 10,
                  marginBottom: 12,
                  background: "#0f172a",
                }}
              />
              <a
                href={googleMapsPin(share.last)}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: "block",
                  textAlign: "center",
                  padding: "12px",
                  borderRadius: 10,
                  background: "#0ea5e9",
                  color: "white",
                  fontWeight: 700,
                  textDecoration: "none",
                  marginBottom: 12,
                }}
              >
                Open {share.driverName}&apos;s pin in Google Maps
              </a>
              <p style={{ margin: 0, color: "#94a3b8", fontSize: "0.85rem", lineHeight: 1.4 }}>
                Follow the pin for {share.driverName}&apos;s phone. The blue dot in Google Maps is
                your own phone. If you open the Maps app, tap the button again after the
                coordinates change.
              </p>
            </>
          ) : (
            <p style={{ margin: 0, color: "#cbd5e1" }}>Waiting for the first GPS fix.</p>
          )}
        </div>
      ))}
    </div>
  );
}
