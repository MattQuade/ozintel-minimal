/** Slippy-map math for the live truck map. No map library. */

export const LIVE_MAP_TILE = 256;

export type LiveMapPin = {
  id: string;
  name: string;
  lat: number;
  lng: number;
};

export type LiveMapView = {
  zoom: number;
  centerX: number;
  centerY: number;
};

export function lngToWorldX(lng: number, zoom: number): number {
  return ((lng + 180) / 360) * 2 ** zoom * LIVE_MAP_TILE;
}

export function latToWorldY(lat: number, zoom: number): number {
  const clamped = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const rad = (clamped * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
    2 ** zoom *
    LIVE_MAP_TILE
  );
}

export function fitLiveMapView(
  pins: Array<{ lat: number; lng: number }>,
  width: number,
  height: number,
  padding = 48
): LiveMapView {
  if (pins.length === 0 || width <= 0 || height <= 0) {
    return { zoom: 5, centerX: lngToWorldX(147, 5), centerY: latToWorldY(-33, 5) };
  }
  if (pins.length === 1) {
    const zoom = 16;
    return {
      zoom,
      centerX: lngToWorldX(pins[0].lng, zoom),
      centerY: latToWorldY(pins[0].lat, zoom),
    };
  }

  const usableW = Math.max(80, width - padding * 2);
  const usableH = Math.max(80, height - padding * 2);
  for (let zoom = 16; zoom >= 3; zoom -= 1) {
    const xs = pins.map((pin) => lngToWorldX(pin.lng, zoom));
    const ys = pins.map((pin) => latToWorldY(pin.lat, zoom));
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    if (spanX <= usableW && spanY <= usableH) {
      return {
        zoom,
        centerX: (Math.min(...xs) + Math.max(...xs)) / 2,
        centerY: (Math.min(...ys) + Math.max(...ys)) / 2,
      };
    }
  }

  const zoom = 3;
  const xs = pins.map((pin) => lngToWorldX(pin.lng, zoom));
  const ys = pins.map((pin) => latToWorldY(pin.lat, zoom));
  return {
    zoom,
    centerX: (Math.min(...xs) + Math.max(...xs)) / 2,
    centerY: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

export function liveMapTiles(
  view: LiveMapView,
  width: number,
  height: number
): Array<{ key: string; left: number; top: number; url: string }> {
  const originX = view.centerX - width / 2;
  const originY = view.centerY - height / 2;
  const maxTile = 2 ** view.zoom;
  const minTileX = Math.floor(originX / LIVE_MAP_TILE);
  const maxTileX = Math.floor((originX + width) / LIVE_MAP_TILE);
  const minTileY = Math.floor(originY / LIVE_MAP_TILE);
  const maxTileY = Math.floor((originY + height) / LIVE_MAP_TILE);
  const tiles: Array<{ key: string; left: number; top: number; url: string }> = [];
  for (let tileY = minTileY; tileY <= maxTileY; tileY += 1) {
    if (tileY < 0 || tileY >= maxTile) continue;
    for (let tileX = minTileX; tileX <= maxTileX; tileX += 1) {
      const wrappedX = ((tileX % maxTile) + maxTile) % maxTile;
      tiles.push({
        key: `${view.zoom}:${wrappedX}:${tileY}`,
        left: tileX * LIVE_MAP_TILE - originX,
        top: tileY * LIVE_MAP_TILE - originY,
        url: `https://tile.openstreetmap.org/${view.zoom}/${wrappedX}/${tileY}.png`,
      });
    }
  }
  return tiles;
}

export function liveMapPinOffset(
  pin: { lat: number; lng: number },
  view: LiveMapView,
  width: number,
  height: number
): { left: number; top: number } {
  return {
    left: lngToWorldX(pin.lng, view.zoom) - (view.centerX - width / 2),
    top: latToWorldY(pin.lat, view.zoom) - (view.centerY - height / 2),
  };
}

export type LiveMapLabelSide = "above" | "below";

/** Keep every name readable when two phones are close together. */
export function liveMapLabelSides(
  pins: Array<{ lat: number; lng: number }>,
  view: LiveMapView,
  width: number,
  height: number
): LiveMapLabelSide[] {
  const offsets = pins.map((pin) => liveMapPinOffset(pin, view, width, height));
  const sides: LiveMapLabelSide[] = offsets.map((offset) =>
    offset.top < 42 ? "below" : "above"
  );
  for (let i = 0; i < offsets.length; i += 1) {
    for (let j = 0; j < i; j += 1) {
      const dx = Math.abs(offsets[i].left - offsets[j].left);
      const dy = Math.abs(offsets[i].top - offsets[j].top);
      if (dx < 96 && dy < 44) {
        sides[i] = sides[j] === "above" ? "below" : "above";
      }
    }
  }
  return sides;
}
