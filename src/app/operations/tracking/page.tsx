"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import PhoneTrackingMap from "@/components/PhoneTrackingMap";
import {
  isNativePhoneTracking,
  startPreciseGps,
  stopPreciseGps,
} from "@/lib/phoneTracking/clientGps";
import {
  formatDistance,
  formatSpeed,
  formatWhen,
} from "@/lib/phoneTracking/geo";
import { readResponseJson } from "@/lib/readResponseJson";

type Trip = {
  startedAt: number;
  stoppedAt: number | null;
  distanceM: number;
  averageSpeedKmh: number;
  pointCount: number;
};

type Phone = {
  email: string;
  name: string;
  sharing: boolean;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  updatedAt: number | null;
  trip: Trip | null;
};

type TrackingPayload = {
  success?: boolean;
  error?: string;
  me?: { email: string; name: string };
  phones?: Phone[];
  token?: string;
};

export default function TrackingPage() {
  const [me, setMe] = useState<{ email: string; name: string } | null>(null);
  const [phones, setPhones] = useState<Phone[]>([]);
  const [status, setStatus] = useState("Restore your account on the home page, then open Tracking.");
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [nativeApp, setNativeApp] = useState(false);
  const [trackingToken, setTrackingToken] = useState("");
  const lastPost = useRef(0);
  const holdStatusUntil = useRef(0);

  const load = useCallback(async () => {
    const res = await fetch(`/api/phone-tracking?_=${Date.now()}`, {
      credentials: "include",
      cache: "no-store",
    });
    const data = await readResponseJson<TrackingPayload>(res);
    if (!res.ok || !data.success) {
      setStatus(data.error || "Restore your account on the home page, then open Tracking.");
      return;
    }
    setMe(data.me || null);
    setPhones(data.phones || []);
    const mine = (data.phones || []).find(
      (phone) => phone.email === (data.me?.email || "").toLowerCase()
    );
    setSharing(Boolean(mine?.sharing));
    if (Date.now() < holdStatusUntil.current) return;
    if (mine?.sharing) {
      setStatus(
        mine.lat != null
          ? `Sharing ${mine.name}. Last precise fix ${formatWhen(mine.updatedAt)}.`
          : "Sharing is on, but this phone has not sent a precise GPS fix yet. Tap Start sharing to try again."
      );
    } else if (data.me) {
      setStatus(`Signed in as ${data.me.name}. Start sharing to put this phone on the map.`);
    }
  }, []);

  useEffect(() => {
    void load();
    void isNativePhoneTracking().then(setNativeApp);
    const timer = window.setInterval(() => {
      void load();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [load]);

  const postFix = useCallback(async (fix: { lat: number; lng: number; accuracy: number | null; at: number }) => {
    const now = Date.now();
    if (now - lastPost.current < 2500) return;
    lastPost.current = now;
    await fetch("/api/phone-tracking/ping", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fix),
    });
  }, []);

  useEffect(() => {
    if (!sharing || !nativeApp || trackingToken) return;
    void fetch("/api/phone-tracking/start", {
      method: "POST",
      credentials: "include",
    })
      .then((res) => readResponseJson<TrackingPayload>(res))
      .then((data) => {
        if (data.success && data.token) setTrackingToken(data.token);
      })
      .catch(() => undefined);
  }, [sharing, nativeApp, trackingToken]);

  useEffect(() => {
    if (!sharing) return;
    if (nativeApp && !trackingToken) return;
    void startPreciseGps(
      (fix) => {
        void postFix(fix);
      },
      (message) => setStatus(message),
      trackingToken
    );
    return () => {
      // Native Android keeps posting after lock or after leaving this page.
      // Stop only when the driver taps Stop sharing.
      if (!nativeApp) void stopPreciseGps();
    };
  }, [sharing, postFix, nativeApp, trackingToken]);

  const startShare = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/phone-tracking/start", {
        method: "POST",
        credentials: "include",
      });
      const data = await readResponseJson<TrackingPayload>(res);
      if (!res.ok || !data.success) {
        setStatus(data.error || "Could not start sharing.");
        return;
      }
      setTrackingToken(data.token || "");
      setSharing(true);
      holdStatusUntil.current = Date.now() + 8000;
      setStatus("Starting GPS. Allow precise location if the phone asks.");
      await startPreciseGps(
        (fix) => {
          holdStatusUntil.current = 0;
          void postFix(fix);
        },
        (message) => {
          holdStatusUntil.current = Date.now() + 8000;
          setStatus(message);
        },
        data.token
      );
      await load();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not start GPS.");
    } finally {
      setBusy(false);
    }
  };

  const stopShare = async () => {
    setBusy(true);
    try {
      await stopPreciseGps();
      setTrackingToken("");
      setSharing(false);
      await fetch("/api/phone-tracking/stop", {
        method: "POST",
        credentials: "include",
      });
      await load();
    } finally {
      setBusy(false);
    }
  };

  const pins = useMemo(
    () =>
      phones
        .filter((phone) => phone.sharing && phone.lat != null && phone.lng != null)
        .map((phone) => ({
          id: phone.email,
          name: phone.name,
          lat: phone.lat as number,
          lng: phone.lng as number,
        })),
    [phones]
  );

  const mine = phones.find((phone) => phone.email === me?.email);
  const logs = phones.filter((phone) => phone.trip);

  return (
    <main
      style={{
        fontFamily: "system-ui",
        background: "#0f172a",
        color: "white",
        minHeight: "100vh",
        padding: 16,
      }}
    >
      <p style={{ margin: "0 0 12px" }}>
        <a href="/operations" style={{ color: "#38bdf8" }}>
          ← Operations
        </a>
      </p>
      <h1 style={{ color: "#22d3ee", marginTop: 0 }}>Tracking</h1>
      <p style={{ color: "#cbd5e1" }}>{status}</p>
      {!nativeApp ? (
        <p style={{ color: "#94a3b8", lineHeight: 1.45 }}>
          Screen-lock tracking needs the OzIntel Alerts Android app. Chrome stops
          GPS when the Samsung locks.{" "}
          <a
            href="https://ozintel.com.au/OzIntel-Alerts-1.0.8.apk"
            style={{ color: "#7dd3fc" }}
          >
            Download OzIntel Alerts 1.0.8
          </a>
          . Install it, restore your account, then start sharing in that app.
        </p>
      ) : (
        <p style={{ color: "#94a3b8", lineHeight: 1.45 }}>
          Allow Precise location and Allow all the time. Tracking then continues
          after the screen locks. A notification stays up while sharing is on.
        </p>
      )}

      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <button
          type="button"
          onClick={() => void startShare()}
          disabled={busy}
          style={shareBtn("#0ea5e9", busy)}
        >
          Start sharing
        </button>
        <button
          type="button"
          onClick={() => void stopShare()}
          disabled={busy || !mine?.sharing}
          style={shareBtn("#475569", busy || !mine?.sharing)}
        >
          Stop sharing
        </button>
      </div>

      {pins.length > 0 ? (
        <PhoneTrackingMap pins={pins} height={380} />
      ) : (
        <p style={{ color: "#94a3b8" }}>
          No phones are on the map yet. Each sharing phone appears here with that
          user&apos;s name.
        </p>
      )}

      <h2 style={{ color: "#7dd3fc", fontSize: "1.1rem" }}>Travel log</h2>
      {logs.length === 0 ? (
        <p style={{ color: "#94a3b8" }}>Start sharing to begin a travel log.</p>
      ) : (
        logs.map((phone) => (
          <div
            key={phone.email}
            style={{
              border: "1px solid #334155",
              borderRadius: 10,
              padding: 12,
              marginBottom: 10,
            }}
          >
            <strong>{phone.name}</strong>
            <div style={{ color: "#cbd5e1", marginTop: 6, lineHeight: 1.5 }}>
              Start: {formatWhen(phone.trip?.startedAt || null)}
              <br />
              Stop: {phone.trip?.stoppedAt ? formatWhen(phone.trip.stoppedAt) : "Still sharing"}
              <br />
              Distance: {formatDistance(phone.trip?.distanceM || 0)}
              <br />
              Average speed: {formatSpeed(phone.trip?.averageSpeedKmh || 0)}
            </div>
          </div>
        ))
      )}
    </main>
  );
}

function shareBtn(background: string, disabled = false): CSSProperties {
  return {
    flex: 1,
    padding: "14px 12px",
    border: "none",
    borderRadius: 10,
    background,
    color: "white",
    fontWeight: 700,
    fontSize: "1rem",
    opacity: disabled ? 0.45 : 1,
    cursor: disabled ? "default" : "pointer",
  };
}
