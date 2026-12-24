"use client";

import { useEffect, useState } from "react";
import {
  googleMapsRouteUrl,
  googleMapsSearchUrl,
} from "@/lib/locationShare/mapsUrls";

type TripPoint = {
  lat: number;
  lng: number;
  at: string;
};

type TripView = {
  id: string;
  driverName: string;
  startedAt: string;
  stoppedAt: string | null;
  distanceM: number;
  distanceKm: number;
  currentSpeedKmh: number;
  averageSpeedKmh: number;
  lastFixAt: string | null;
  pointCount: number;
  start: TripPoint | null;
  end: TripPoint | null;
  points: TripPoint[];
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

function RouteSketch({ points }: { points: TripPoint[] }) {
  if (points.length === 0) {
    return <p style={{ margin: 0, color: "#cbd5e1" }}>Waiting for the first GPS point.</p>;
  }
  const lats = points.map((point) => point.lat);
  const lngs = points.map((point) => point.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const pad = 12;
  const width = 320;
  const height = 180;
  const spanLat = Math.max(maxLat - minLat, 0.0003);
  const spanLng = Math.max(maxLng - minLng, 0.0003);
  const xy = (point: TripPoint) => {
    const x = pad + ((point.lng - minLng) / spanLng) * (width - pad * 2);
    const y = pad + ((maxLat - point.lat) / spanLat) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };
  const start = points[0];
  const end = points[points.length - 1];
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Trip route"
      style={{
        width: "100%",
        height: 180,
        background: "#0f172a",
        borderRadius: 10,
        display: "block",
      }}
    >
      <polyline
        fill="none"
        stroke="#38bdf8"
        strokeWidth="3"
        points={points.map(xy).join(" ")}
      />
      <circle cx={xy(start).split(",")[0]} cy={xy(start).split(",")[1]} r="5" fill="#86efac" />
      <circle cx={xy(end).split(",")[0]} cy={xy(end).split(",")[1]} r="5" fill="#f97316" />
    </svg>
  );
}

function TripCard({ trip, title }: { trip: TripView; title: string }) {
  const driving = !trip.stoppedAt;
  return (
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
      <p style={{ margin: "0 0 8px", fontWeight: 700, fontSize: "1.15rem" }}>{title}</p>
      <p style={{ margin: "0 0 6px", color: driving ? "#86efac" : "#cbd5e1", fontWeight: 700 }}>
        {driving ? "Still driving" : "Stopped"}
      </p>
      <p style={{ margin: "0 0 6px", color: "#f8fafc" }}>
        Start: {formatSydney(trip.startedAt)} Sydney
      </p>
      <p style={{ margin: "0 0 6px", color: "#f8fafc" }}>
        Stop: {trip.stoppedAt ? `${formatSydney(trip.stoppedAt)} Sydney` : "Not yet"}
      </p>
      <p style={{ margin: "0 0 6px", color: "#f8fafc", fontWeight: 700, fontSize: "1.15rem" }}>
        {trip.distanceM < 1000
          ? `${trip.distanceM} m`
          : `${(trip.distanceM / 1000).toFixed(1)} km`}
      </p>
      <p style={{ margin: "0 0 6px", color: "#f8fafc" }}>
        Speed now: {trip.currentSpeedKmh.toFixed(0)} km/h
      </p>
      <p style={{ margin: "0 0 12px", color: "#f8fafc" }}>
        Average speed: {trip.averageSpeedKmh.toFixed(0)} km/h
      </p>
      <RouteSketch points={trip.points} />
      <p style={{ margin: "10px 0 6px", color: "#94a3b8", fontSize: "0.9rem" }}>
        {trip.pointCount} route {trip.pointCount === 1 ? "point" : "points"}
        {trip.start
          ? ` · start ${trip.start.lat.toFixed(5)}, ${trip.start.lng.toFixed(5)}`
          : ""}
        {trip.end
          ? ` · latest ${trip.end.lat.toFixed(5)}, ${trip.end.lng.toFixed(5)}`
          : ""}
      </p>
      {trip.points.length > 0 ? (
        <a
          href={googleMapsRouteUrl(trip.points)}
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
            marginTop: 8,
          }}
        >
          Open this route in Google Maps
        </a>
      ) : null}
      {trip.end ? (
        <a
          href={googleMapsSearchUrl(trip.end.lat, trip.end.lng)}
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
            marginTop: 8,
          }}
        >
          Open latest pin in Google Maps
        </a>
      ) : null}
    </div>
  );
}

export default function TripLogPage() {
  const [latest, setLatest] = useState<TripView | null>(null);
  const [previous, setPrevious] = useState<TripView | null>(null);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      void fetch("/api/location-share/trip", { credentials: "include", cache: "no-store" })
        .then(async (res) => {
          const data = await res.json().catch(() => null);
          if (cancelled) return;
          if (!res.ok || !data?.success) {
            setError(data?.error || "Restore Matt Quade to open the trip log.");
            setLatest(null);
            setPrevious(null);
            setLoaded(true);
            return;
          }
          setError("");
          setLatest(data.latest || null);
          setPrevious(data.previous || null);
          setLoaded(true);
        })
        .catch(() => {
          if (!cancelled) {
            setError("Could not load the trip log.");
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
      <h1 style={{ color: "#22d3ee", marginBottom: 8 }}>Trip log</h1>
      <p style={{ color: "#94a3b8", marginTop: 0 }}>
        Distance, speed, start, stop, and route for Matt Quade while truck location is sharing.
      </p>
      <p>
        <a href="/location" style={{ color: "#7dd3fc", marginRight: 16 }}>
          Live map
        </a>
        <a href="/" style={{ color: "#7dd3fc" }}>
          Back to OzIntel
        </a>
      </p>
      {error ? <p style={{ color: "#fca5a5" }}>{error}</p> : null}
      {loaded && !error && !latest ? (
        <p style={{ color: "#cbd5e1" }}>
          Start sharing truck location to begin a trip log.
        </p>
      ) : null}
      {latest ? <TripCard trip={latest} title="This trip" /> : null}
      {previous ? <TripCard trip={previous} title="Previous trip" /> : null}
    </div>
  );
}
