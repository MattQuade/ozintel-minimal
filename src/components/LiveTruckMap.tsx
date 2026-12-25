"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  fitLiveMapView,
  liveMapLabelSides,
  liveMapPinOffset,
  liveMapTiles,
  type LiveMapPin,
} from "@/lib/locationShare/liveMapView";

const PIN_COLORS = ["#ef4444", "#38bdf8", "#f59e0b", "#a78bfa", "#34d399", "#fb7185"];

export function LiveTruckMap({
  pins,
  height,
}: {
  pins: LiveMapPin[];
  height: number;
}) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(360);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const update = () => setWidth(Math.max(240, Math.round(frame.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const view = useMemo(
    () => fitLiveMapView(pins, width, height),
    [pins, width, height]
  );
  const tiles = useMemo(() => liveMapTiles(view, width, height), [view, width, height]);
  const labelSides = useMemo(
    () => liveMapLabelSides(pins, view, width, height),
    [pins, view, width, height]
  );

  return (
    <div
      ref={frameRef}
      style={{
        position: "relative",
        width: "100%",
        height,
        overflow: "hidden",
        borderRadius: 10,
        background: "#0f172a",
        marginBottom: 12,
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
      {pins.map((pin, index) => {
        const offset = liveMapPinOffset(pin, view, width, height);
        const color = PIN_COLORS[index % PIN_COLORS.length];
        const labelBelow = labelSides[index] === "below";
        return (
          <div
            key={pin.id}
            style={{
              position: "absolute",
              left: offset.left,
              top: offset.top,
              transform: labelBelow ? "translate(-50%, 0)" : "translate(-50%, -100%)",
              pointerEvents: "none",
              zIndex: 2 + index,
            }}
          >
            {labelBelow ? (
              <div
                style={{
                  width: 16,
                  height: 16,
                  margin: "0 auto 2px",
                  borderRadius: "50% 50% 50% 0",
                  background: color,
                  transform: "rotate(-45deg)",
                  border: "2px solid white",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.4)",
                }}
              />
            ) : null}
            <div
              style={{
                background: color,
                color: "white",
                fontSize: 11,
                fontWeight: 700,
                padding: "2px 6px",
                borderRadius: 8,
                whiteSpace: "nowrap",
                marginBottom: labelBelow ? 0 : 2,
                marginTop: labelBelow ? 2 : 0,
                boxShadow: "0 1px 4px rgba(0,0,0,0.35)",
              }}
            >
              {pin.name}
            </div>
            {labelBelow ? null : (
              <div
                style={{
                  width: 16,
                  height: 16,
                  margin: "0 auto",
                  borderRadius: "50% 50% 50% 0",
                  background: color,
                  transform: "rotate(-45deg)",
                  border: "2px solid white",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.4)",
                }}
              />
            )}
          </div>
        );
      })}
      {pins.length > 1 ? (
        <div
          style={{
            position: "absolute",
            left: 6,
            top: 6,
            zIndex: 4,
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          {pins.map((pin, index) => (
            <div
              key={`legend-${pin.id}`}
              style={{
                background: PIN_COLORS[index % PIN_COLORS.length],
                color: "white",
                fontSize: 11,
                fontWeight: 700,
                padding: "2px 6px",
                borderRadius: 8,
                boxShadow: "0 1px 4px rgba(0,0,0,0.35)",
              }}
            >
              {pin.name}
            </div>
          ))}
        </div>
      ) : null}
      <div
        style={{
          position: "absolute",
          right: 6,
          bottom: 4,
          zIndex: 3,
          fontSize: 10,
          color: "#0f172a",
          background: "rgba(255,255,255,0.82)",
          padding: "1px 5px",
          borderRadius: 4,
        }}
      >
        © OpenStreetMap
      </div>
    </div>
  );
}
