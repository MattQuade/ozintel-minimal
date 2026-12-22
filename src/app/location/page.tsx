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
    const timer = window.setInterval(load, 8000);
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
        Live position from a phone that is sharing with you.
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
              <p style={{ margin: "0 0 6px", color: "#cbd5e1" }}>
                {share.last.lat.toFixed(5)}, {share.last.lng.toFixed(5)}
              </p>
              <p style={{ margin: "0 0 12px", color: "#94a3b8" }}>
                {formatSydney(share.last.at)} Sydney
                {share.last.accuracy != null && share.last.accuracy > 0
                  ? ` · about ${Math.round(share.last.accuracy)} m`
                  : ""}
              </p>
              <a
                href={`https://maps.google.com/?q=${share.last.lat},${share.last.lng}&z=18`}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: "block",
                  textAlign: "center",
                  padding: 12,
                  borderRadius: 10,
                  background: "#0ea5e9",
                  color: "white",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                Open in Maps
              </a>
            </>
          ) : (
            <p style={{ margin: 0, color: "#cbd5e1" }}>Waiting for the first GPS fix.</p>
          )}
        </div>
      ))}
    </div>
  );
}
