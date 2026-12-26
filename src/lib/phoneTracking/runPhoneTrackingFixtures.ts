/**
 * Phone tracking distance, precise GPS, and trip averages.
 * Run: npx tsx src/lib/phoneTracking/runPhoneTrackingFixtures.ts
 */

import {
  addTripDistance,
  averageSpeedKmh,
  isPreciseFix,
  metresBetween,
  parseGpsFix,
} from "./geo";
import { fitMapView, panView, zoomView } from "./mapView";

const checks: string[] = [];

function eq(name: string, actual: unknown, expected: unknown) {
  if (actual !== expected) {
    throw new Error(`${name}: expected ${String(expected)}, got ${String(actual)}`);
  }
  checks.push(name);
}

function near(name: string, actual: number, expected: number, tol: number) {
  if (Math.abs(actual - expected) > tol) {
    throw new Error(`${name}: expected ${expected}±${tol}, got ${actual}`);
  }
  checks.push(name);
}

eq(
  "precise fix accepts a 12 m Android GPS read",
  isPreciseFix({ lat: -35.12, lng: 147.37, accuracy: 12 }),
  true
);
eq(
  "coarse 1500 m Android grid is rejected",
  isPreciseFix({ lat: -35.12, lng: 147.37, accuracy: 1500 }),
  false
);
eq(
  "unknown accuracy is not treated as precise",
  isPreciseFix({ lat: -35.12, lng: 147.37, accuracy: null }),
  false
);
eq(
  "missing lat does not become Null Island",
  parseGpsFix({ lng: 147.37, accuracy: 12, at: 1 }),
  null
);
eq(
  "empty accuracy is rejected",
  parseGpsFix({ lat: -35.12, lng: 147.37, accuracy: "", at: 1 }),
  null
);

const wagga = { lat: -35.1082, lng: 147.3598, at: 1_000 };
const nearby = { lat: -35.10825, lng: 147.3598, at: 5_000 };
near("nearby points are a few metres apart", metresBetween(wagga, nearby), 5.6, 2);
eq("jitter under 8 m does not add trip distance", addTripDistance(0, wagga, nearby), 0);

const moved = { lat: -35.1092, lng: 147.3598, at: 20_000 };
const distance = addTripDistance(0, wagga, moved);
near("a real move adds distance", distance, 111, 15);
eq(
  "a teleport jump does not add trip distance",
  addTripDistance(0, wagga, { lat: -33.86, lng: 151.21, at: 5_000 }),
  0
);
near(
  "average speed uses distance over time",
  averageSpeedKmh(1000, 0, 10 * 60 * 1000),
  6,
  0.01
);

const one = fitMapView([wagga], 360, 360);
eq("one pin starts zoomed in", one.zoom, 16);
const zoomedOut = zoomView(one, one.zoom - 1);
eq("map can shrink one zoom level", zoomedOut.zoom, 15);
const zoomedIn = zoomView(one, one.zoom + 1);
eq("map can expand one zoom level", zoomedIn.zoom, 17);
const panned = panView(one, 0, 1_000_000);
eq("vertical pan stays on the map", panned.centerY >= 0, true);

console.log(`phone tracking fixtures ok (${checks.length})`);
