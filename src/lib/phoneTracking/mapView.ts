/** Slippy-map math for the Tracking map. No map library. */

export const MAP_TILE = 256;
export const MIN_ZOOM = 3;
export const MAX_ZOOM = 18;

export type MapPin = {
  id: string;
  name: string;
  lat: number;
  lng: number;
};

export type MapView = {
  zoom: number;
  centerX: number;
  centerY: number;
};

export function lngToWorldX(lng: number, zoom: number): number {
  return ((lng + 180) / 360) * 2 ** zoom * MAP_TILE;
}

export function latToWorldY(lat: number, zoom: number): number {
  const clamped = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const rad = (clamped * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
    2 ** zoom *
    MAP_TILE
  );
}

export function clampZoom(zoom: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(zoom)));
}

function worldSize(zoom: number): number {
  return 2 ** zoom * MAP_TILE;
}

function wrapX(x: number, zoom: number): number {
  const size = worldSize(zoom);
  return ((x % size) + size) % size;
}

function unwrapXs(xs: number[], zoom: number): number[] {
  if (xs.length === 0) return xs;
  const size = worldSize(zoom);
  const origin = xs[0];
  return xs.map((x) => {
    let next = x;
    if (next - origin > size / 2) next -= size;
    if (origin - next > size / 2) next += size;
    return next;
  });
}

export function fitMapView(
  pins: Array<{ lat: number; lng: number }>,
  width: number,
  height: number,
  padding = 56
): MapView {
  if (pins.length === 0 || width <= 0 || height <= 0) {
    return {
      zoom: 5,
      centerX: lngToWorldX(147, 5),
      centerY: latToWorldY(-33, 5),
    };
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
  for (let zoom = 16; zoom >= MIN_ZOOM; zoom -= 1) {
    const xs = unwrapXs(
      pins.map((pin) => lngToWorldX(pin.lng, zoom)),
      zoom
    );
    const ys = pins.map((pin) => latToWorldY(pin.lat, zoom));
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    if (spanX <= usableW && spanY <= usableH) {
      return {
        zoom,
        centerX: wrapX((Math.min(...xs) + Math.max(...xs)) / 2, zoom),
        centerY: (Math.min(...ys) + Math.max(...ys)) / 2,
      };
    }
  }
  const zoom = MIN_ZOOM;
  const xs = unwrapXs(
    pins.map((pin) => lngToWorldX(pin.lng, zoom)),
    zoom
  );
  const ys = pins.map((pin) => latToWorldY(pin.lat, zoom));
  return {
    zoom,
    centerX: wrapX((Math.min(...xs) + Math.max(...xs)) / 2, zoom),
    centerY: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

export function zoomView(view: MapView, nextZoom: number): MapView {
  const zoom = clampZoom(nextZoom);
  if (zoom === view.zoom) return view;
  const scale = 2 ** (zoom - view.zoom);
  return {
    zoom,
    centerX: view.centerX * scale,
    centerY: view.centerY * scale,
  };
}

export function panView(view: MapView, dx: number, dy: number): MapView {
  const size = worldSize(view.zoom);
  const nextY = Math.max(0, Math.min(size, view.centerY - dy));
  return {
    zoom: view.zoom,
    centerX: wrapX(view.centerX - dx, view.zoom),
    centerY: nextY,
  };
}

export function mapTiles(view: MapView, width: number, height: number) {
  const tiles: Array<{ key: string; url: string; left: number; top: number }> = [];
  const left = view.centerX - width / 2;
  const top = view.centerY - height / 2;
  const max = 2 ** view.zoom;
  const x0 = Math.floor(left / MAP_TILE);
  const y0 = Math.floor(top / MAP_TILE);
  const x1 = Math.floor((left + width) / MAP_TILE);
  const y1 = Math.floor((top + height) / MAP_TILE);
  for (let x = x0; x <= x1; x += 1) {
    for (let y = y0; y <= y1; y += 1) {
      if (y < 0 || y >= max) continue;
      const wrappedX = ((x % max) + max) % max;
      tiles.push({
        key: `${view.zoom}-${wrappedX}-${y}-${x}`,
        url: `https://tile.openstreetmap.org/${view.zoom}/${wrappedX}/${y}.png`,
        left: x * MAP_TILE - left,
        top: y * MAP_TILE - top,
      });
    }
  }
  return tiles;
}

export function pinOffset(
  pin: { lat: number; lng: number },
  view: MapView,
  width: number,
  height: number
): { left: number; top: number } {
  const size = worldSize(view.zoom);
  let left = lngToWorldX(pin.lng, view.zoom) - (view.centerX - width / 2);
  if (left - width / 2 > size / 2) left -= size;
  if (width / 2 - left > size / 2) left += size;
  return {
    left,
    top: latToWorldY(pin.lat, view.zoom) - (view.centerY - height / 2),
  };
}
