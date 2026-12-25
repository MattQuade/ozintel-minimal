"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  flushDeviceGps,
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

function ageLabel(iso: string | undefined, phoneHasFix = false): string {
  if (!iso) {
    return phoneHasFix
      ? "Phone GPS is in. Sending this fix now"
      : "Waiting for the first GPS fix";
  }
  const ageMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ageMs) || ageMs < 0) return formatSydney(iso);
  const secs = Math.floor(ageMs / 1000);
  if (secs < 90) return `Coordinates changed ${secs}s ago`;
  const mins = Math.floor(secs / 60);
  return `Coordinates last changed ${mins} min ago`;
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
  const activeEmail = useRef("");

  const load = async () => {
    try {
      const res = await fetch(`/api/location-share?_=${Date.now()}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) return;
      setSharing(data.sharing || null);
      const watchingShares = Array.isArray(data.watching) ? data.watching : [];
      const mine = data.sharing?.active ? data.sharing : null;
      const shares = [...watchingShares];
      if (
        mine &&
        !shares.some((share: ShareView) => share.driverEmail === mine.driverEmail)
      ) {
        shares.push(mine);
      }
      setWatching(shares);
      if (data.sharing?.active) {
        if (!trackingOn.current) {
          trackingOn.current = true;
          try {
            const tracking = await startLocationTracking();
            setNativeApp(tracking.native);
          } catch (err) {
            trackingOn.current = false;
            const detail = err instanceof Error ? err.message : "";
            setMessage(detail || "Precise location is required to share the truck.");
          }
        }
        if (!data.sharing.last) void flushDeviceGps();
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
      if (activeEmail.current && activeEmail.current !== userEmail) {
        await stopLocationTracking();
      }
      activeEmail.current = userEmail;
      setNativeApp(await isNativeLocationShare());
      if (!cancelled) await load();
    })();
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
      trackingOn.current = true;
      setSharing(data.sharing);
      setBusy(false);
      const tracking = await startLocationTracking();
      setNativeApp(tracking.native);
      setMessage(
        tracking.native
          ? `Sharing with ${data.sharing.viewerName}. Waiting for this phone’s GPS.`
          : `Sharing with ${data.sharing.viewerName} while OzIntel stays open. Screen-lock sharing needs the OzIntel Alerts phone app.`
      );
    } catch (err) {
      const detail = err instanceof Error ? err.message : "";
      setMessage(detail || "Could not start sharing. Try again.");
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
      await load();
      setMessage("Location sharing stopped.");
    } catch {
      setMessage("Could not stop sharing. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ margin: "18px auto", width: "90%", maxWidth: 400, textAlign: "left" }}>
      {watching.length > 0 ? (
        <Link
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
            marginBottom: 12,
          }}
        >
          {watching.length > 1 ? "Open live map" : `Open ${watching[0].driverName}'s live map`}
        </Link>
      ) : null}
      {userEmail.trim().toLowerCase() === "mattquade2000@gmail.com" ? (
        <Link
          href="/location/log"
          style={{
            display: "block",
            textAlign: "center",
            padding: "12px",
            borderRadius: 10,
            background: "#334155",
            color: "white",
            fontWeight: 700,
            textDecoration: "none",
            marginBottom: 12,
          }}
        >
          Open trip log
        </Link>
      ) : null}
      {watching.map((share) => {
        const ownPhoneGps =
          sharing?.active &&
          share.driverEmail === sharing.driverEmail &&
          deviceGps
            ? deviceGps
            : null;
        const ownPhoneFix = ownPhoneGps && !ownPhoneGps.coarse ? ownPhoneGps : null;
        const shown = share.last
          ? share.last
          : ownPhoneFix
            ? {
                lat: ownPhoneFix.lat,
                lng: ownPhoneFix.lng,
                accuracy: ownPhoneFix.accuracy,
                at: new Date(ownPhoneFix.at).toISOString(),
              }
            : null;
        return (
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
            {share.last
              ? ageLabel(share.last.at)
              : shown
                ? "Phone GPS is in. Sending this fix now"
                : ownPhoneGps?.coarse
                  ? "This phone has approximate GPS. Waiting for a precise fix"
                  : ageLabel(undefined)}
            {shown?.accuracy != null && shown.accuracy > 0
              ? ` · about ${Math.round(shown.accuracy)} m`
              : ""}
          </p>
          {shown ? (
            <p style={{ margin: "0 0 10px", color: "#f8fafc", fontWeight: 700 }}>
              {shown.lat.toFixed(5)}, {shown.lng.toFixed(5)}
            </p>
          ) : ownPhoneGps ? (
            <p style={{ margin: 0, color: "#e2e8f0" }}>
              {ownPhoneGps.lat.toFixed(5)}, {ownPhoneGps.lng.toFixed(5)}
            </p>
          ) : (
            <p style={{ margin: 0, color: "#e2e8f0" }}>Waiting for GPS from the truck phone.</p>
          )}
        </div>
        );
      })}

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
          Share this phone with one OzIntel user, including yourself, while you drive. Safe Arrival and SEND HELP stay the same.
        </p>
        {sharing?.active ? (
          <>
            <p style={{ margin: "0 0 10px", color: "#86efac" }}>
              Sharing with {sharing.viewerName}.{" "}
              {deviceGps?.coarse && !sharing.last
                ? "Waiting for precise GPS"
                : ageLabel(sharing.last?.at, Boolean(deviceGps || sharing.last))}
              .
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
            {deviceGps?.coarse ? (
              <p style={{ margin: "0 0 10px", color: "#fbbf24", fontSize: "0.9rem", lineHeight: 1.4 }}>
                This phone is giving approximate location, about 2 km. Turn on Precise location for OzIntel Alerts, then start sharing again.
              </p>
            ) : null}
            {deviceGps && (deviceGps.stale || nowMs - deviceGps.at >= 20000) ? (
              <p style={{ margin: "0 0 10px", color: "#fbbf24", fontSize: "0.9rem", lineHeight: 1.4 }}>
                This phone is still reporting the same coordinates. Keep OzIntel open with the screen on.
              </p>
            ) : null}
            <button
              type="button"
              onClick={() => void stopShare()}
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
              {busy ? "Starting…" : "Start sharing"}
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
