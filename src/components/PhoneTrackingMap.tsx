"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  fitMapView,
  mapTiles,
  panView,
  pinOffset,
  zoomView,
  type MapPin,
  type MapView,
} from "@/lib/phoneTracking/mapView";

const PIN_COLORS = ["#ef4444", "#38bdf8", "#f59e0b", "#a78bfa", "#34d399", "#fb7185"];

export default function PhoneTrackingMap({
  pins,
  height = 360,
}: {
  pins: MapPin[];
  height?: number;
}) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(360);
  const [view, setView] = useState<MapView | null>(null);
  const fittedFor = useRef("");
  const drag = useRef<{ x: number; y: number } | null>(null);
  const pinch = useRef<number | null>(null);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const update = () => setWidth(Math.max(240, Math.round(frame.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const pinKey = pins.map((pin) => pin.id).sort().join("|");

  useEffect(() => {
    if (pins.length === 0) return;
    if (fittedFor.current === pinKey && view) return;
    fittedFor.current = pinKey;
    setView(fitMapView(pins, width, height));
  }, [pinKey, pins, width, height, view]);

  const tiles = useMemo(
    () => (view ? mapTiles(view, width, height) : []),
    [view, width, height]
  );

  const zoomBy = (delta: number) => {
    setView((current) => (current ? zoomView(current, current.zoom + delta) : current));
  };

  return (
    <div style={{ marginBottom: 12 }}>
      <div
        ref={frameRef}
        onWheel={(event) => {
          event.preventDefault();
          zoomBy(event.deltaY < 0 ? 1 : -1);
        }}
        onPointerDown={(event) => {
          if ((event.target as HTMLElement).closest("button")) return;
          drag.current = { x: event.clientX, y: event.clientY };
          (event.currentTarget as HTMLDivElement).setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const dx = event.clientX - drag.current.x;
          const dy = event.clientY - drag.current.y;
          drag.current = { x: event.clientX, y: event.clientY };
          setView((current) => (current ? panView(current, dx, dy) : current));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onTouchStart={(event) => {
          if (event.touches.length === 2) {
            const [a, b] = [event.touches[0], event.touches[1]];
            pinch.current = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
          }
        }}
        onTouchMove={(event) => {
          if (event.touches.length !== 2 || pinch.current == null) return;
          const [a, b] = [event.touches[0], event.touches[1]];
          const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
          if (dist > pinch.current + 24) {
            zoomBy(1);
            pinch.current = dist;
          } else if (dist < pinch.current - 24) {
            zoomBy(-1);
            pinch.current = dist;
          }
        }}
        onTouchEnd={() => {
          pinch.current = null;
        }}
        style={{
          position: "relative",
          width: "100%",
          height,
          overflow: "hidden",
          borderRadius: 10,
          background: "#0f172a",
          touchAction: "none",
        }}
      >
        {tiles.map((tile) => (
          <img
            key={tile.key}
            alt=""
            src={tile.url}
            draggable={false}
            style={{
              position: "absolute",
              left: tile.left,
              top: tile.top,
              width: 256,
              height: 256,
              maxWidth: "none",
            }}
          />
        ))}
        {view
          ? pins.map((pin, index) => {
              const offset = pinOffset(pin, view, width, height);
              const color = PIN_COLORS[index % PIN_COLORS.length];
              return (
                <div
                  key={pin.id}
                  style={{
                    position: "absolute",
                    left: offset.left,
                    top: offset.top,
                    transform: "translate(-50%, -100%)",
                    pointerEvents: "none",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      background: color,
                      color: "#0f172a",
                      fontWeight: 700,
                      fontSize: 12,
                      padding: "2px 6px",
                      borderRadius: 6,
                      whiteSpace: "nowrap",
                      marginBottom: 2,
                    }}
                  >
                    {pin.name}
                  </div>
                  <div
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: "50% 50% 50% 0",
                      background: color,
                      transform: "rotate(-45deg)",
                      margin: "0 auto",
                      border: "2px solid white",
                    }}
                  />
                </div>
              );
            })
          : null}
        <div
          style={{
            position: "absolute",
            right: 8,
            top: 8,
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <button
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => zoomBy(1)}
            style={zoomBtn}
          >
            +
          </button>
          <button
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => zoomBy(-1)}
            style={zoomBtn}
          >
            −
          </button>
          <button
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => {
              fittedFor.current = pinKey;
              setView(fitMapView(pins, width, height));
            }}
            style={{ ...zoomBtn, fontSize: 11, width: 44 }}
          >
            Fit
          </button>
        </div>
      </div>
      <p style={{ color: "#94a3b8", fontSize: 13, margin: "8px 0 0" }}>
        Pinch or use + / − to expand and shrink the map. Drag to move it.
      </p>
    </div>
  );
}

const zoomBtn: CSSProperties = {
  width: 36,
  height: 36,
  border: "none",
  borderRadius: 8,
  background: "#0f172a",
  color: "white",
  fontSize: 20,
  fontWeight: 700,
};
