"use client";

import { useEffect, useRef, useState } from "react";
import {
  isNativeLocationShare,
  startLocationTracking,
  stopLocationTracking,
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
  active: boolean;
  driverEmail: string;
  driverName: string;
  viewerEmail: string;
  viewerName: string;
  startedAt: string;
  last: LocationFix | null;
};

function formatSydney(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-AU", {
    timeZone: "Australia/Sydney",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function ageLabel(iso: string | undefined): string {
  if (!iso) return "Waiting for the first GPS fix";
  const ageMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ageMs) || ageMs < 0) return formatSydney(iso);
  const secs = Math.floor(ageMs / 1000);
  if (secs < 20) return `Updated ${secs}s ago`;
  if (secs < 90) return `Updated ${secs}s ago`;
  const mins = Math.floor(secs / 60);
  return `Last seen ${mins} min ago`;
}

export default function TruckLocationShare({ userEmail }: { userEmail: string }) {
  const [viewer, setViewer] = useState("");
  const [sharing, setSharing] = useState<ShareView | null>(null);
  const [watching, setWatching] = useState<ShareView[]>([]);
  const [nativeApp, setNativeApp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [deviceGps, setDeviceGps] = useState<DeviceGpsView | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const trackingOn = useRef(false);

  const load = async () => {
    try {
      const res = await fetch("/api/location-share", {
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) return;
      setSharing(data.sharing || null);
      setWatching(Array.isArray(data.watching) ? data.watching : []);
      if (data.sharing?.active) {
        if (!trackingOn.current) {
          trackingOn.current = true;
          const tracking = await startLocationTracking();
          setNativeApp(tracking.native);
        }
      } else if (trackingOn.current) {
        trackingOn.current = false;
        await stopLocationTracking();
      }
    } catch {
      // Home stays usable if this poll fails.
    }
  };

  useEffect(() => {
    let cancelled = false;
    setSharing(null);
    setWatching([]);
    setMessage("");
    trackingOn.current = false;
    void (async () => {
      await stopLocationTracking();
      if (cancelled) return;
      setNativeApp(await isNativeLocationShare());
      if (!cancelled) await load();
    })();
    const onShow = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onShow);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 8000);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onShow);
      window.clearInterval(timer);
    };
    // Reload when the restored account changes. Polling handles later updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userEmail]);

  useEffect(() => subscribeDeviceGps(setDeviceGps), []);

  useEffect(() => {
    if (!sharing?.active) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [sharing?.active]);

  const startShare = async () => {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/location-share/start", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        credentials: "include",
        body: JSON.stringify({ viewer }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setMessage(data.error || "Could not start sharing.");
        return;
      }
      const tracking = await startLocationTracking();
      trackingOn.current = true;
      setSharing(data.sharing);
      setNativeApp(tracking.native);
      setMessage(
        tracking.native
          ? `Sharing with ${data.sharing.viewerName}. This keeps going if the screen locks.`
          : `Sharing with ${data.sharing.viewerName} while OzIntel stays open. Screen-lock sharing needs the OzIntel Alerts phone app.`
      );
    } catch {
      setMessage("Could not start sharing. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const stopShare = async () => {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await fetch("/api/location-share/stop", {
        method: "POST",
        credentials: "include",
      });
      await stopLocationTracking();
      trackingOn.current = false;
      setSharing(null);
      setMessage("Location sharing stopped.");
    } catch {
      setMessage("Could not stop sharing. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ margin: "18px auto", width: "90%", maxWidth: 400, textAlign: "left" }}>
      {watching.map((share) => (
        <div
          key={share.driverEmail}
          style={{
            marginBottom: 12,
            padding: 14,
            borderRadius: 12,
            background: "#1e3a5f",
            border: "1px solid #7dd3fc",
            color: "#f8fafc",
          }}
        >
          <p style={{ margin: "0 0 6px", fontWeight: 700 }}>
            {share.driverName} is sharing truck location
          </p>
          <p style={{ margin: "0 0 10px", color: "#bae6fd", fontSize: "0.95rem" }}>
            {ageLabel(share.last?.at)}
            {share.last?.accuracy != null && share.last.accuracy > 0
              ? ` · about ${Math.round(share.last.accuracy)} m`
              : ""}
          </p>
          {share.last ? (
            <a
              href="/location"
              style={{
                display: "block",
                textAlign: "center",
                padding: "12px",
                borderRadius: 10,
                background: "#0ea5e9",
                color: "white",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              Open {share.driverName}&apos;s live map
            </a>
          ) : (
            <p style={{ margin: 0, color: "#e2e8f0" }}>Waiting for GPS from the truck phone.</p>
          )}
          <p style={{ margin: "10px 0 0", color: "#bae6fd", fontSize: "0.85rem", lineHeight: 1.4 }}>
            Stay on that page and follow the pin. The blue dot in Google Maps is your own phone.
          </p>
        </div>
      ))}

      <div
        style={{
          padding: 14,
          borderRadius: 12,
          background: "#1e2937",
          border: "1px solid #334155",
        }}
      >
        <p style={{ margin: "0 0 6px", fontWeight: 700, fontSize: "1.05rem" }}>
          Truck location
        </p>
        <p style={{ margin: "0 0 12px", color: "#94a3b8", fontSize: "0.9rem", lineHeight: 1.4 }}>
          Share this phone with one OzIntel user while you drive. Safe Arrival and SEND HELP stay the same.
        </p>
        {sharing?.active ? (
          <>
            <p style={{ margin: "0 0 10px", color: "#86efac" }}>
              Sharing with {sharing.viewerName}. {ageLabel(sharing.last?.at)}.
            </p>
            {deviceGps ? (
              <p style={{ margin: "0 0 10px", color: deviceGps.stale || nowMs - deviceGps.at >= 20000 ? "#fbbf24" : "#e2e8f0" }}>
                This phone GPS: {deviceGps.lat.toFixed(5)}, {deviceGps.lng.toFixed(5)}.
                {" "}
                Read {Math.max(0, Math.floor((nowMs - deviceGps.at) / 1000))}s ago.
              </p>
            ) : sharing.last ? (
              <p style={{ margin: "0 0 10px", color: "#e2e8f0" }}>
                This phone: {sharing.last.lat.toFixed(5)}, {sharing.last.lng.toFixed(5)}.
              </p>
            ) : (
              <p style={{ margin: "0 0 10px", color: "#e2e8f0" }}>Waiting for this phone’s GPS.</p>
            )}
            {deviceGps && (deviceGps.stale || nowMs - deviceGps.at >= 20000) ? (
              <p style={{ margin: "0 0 10px", color: "#fbbf24", fontSize: "0.9rem", lineHeight: 1.4 }}>
                This phone has not produced a new GPS reading. Keep OzIntel open with the screen on.
              </p>
            ) : null}
            {deviceGps ? (
              <a
                href={`https://maps.google.com/?q=${deviceGps.lat},${deviceGps.lng}&z=18`}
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
                  marginBottom: 10,
                }}
              >
                Open this phone’s pin in Google Maps
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => void stopShare()}
              disabled={busy}
              style={{
                width: "100%",
                padding: 14,
                border: "none",
                borderRadius: 10,
                background: "#64748b",
                color: "white",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Stop sharing
            </button>
          </>
        ) : (
          <>
            <input
              value={viewer}
              onChange={(e) => setViewer(e.target.value)}
              placeholder="Viewer email, phone, or exact name"
              autoComplete="off"
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: 12,
                borderRadius: 8,
                border: "1px solid #475569",
                background: "#0f172a",
                color: "white",
                marginBottom: 10,
              }}
            />
            <button
              type="button"
              onClick={() => void startShare()}
              disabled={busy}
              style={{
                width: "100%",
                padding: 14,
                border: "none",
                borderRadius: 10,
                background: "#0ea5e9",
                color: "white",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Start sharing
            </button>
          </>
        )}
        <p style={{ margin: "10px 0 0", color: "#94a3b8", fontSize: "0.82rem", lineHeight: 1.4 }}>
          {nativeApp
            ? "OzIntel Alerts can keep sending location after the screen locks. Allow Always location if the phone asks."
            : "On this website, keep OzIntel open and the screen awake. If the screen locks, sharing pauses. Screen-lock sharing needs the OzIntel Alerts phone app."}
        </p>
        {message ? (
          <p style={{ margin: "10px 0 0", color: "#e2e8f0", fontSize: "0.9rem" }}>{message}</p>
        ) : null}
      </div>
    </div>
  );
}
