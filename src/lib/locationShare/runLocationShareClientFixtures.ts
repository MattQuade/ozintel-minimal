/**
 * Browser GPS reads used while sharing truck location.
 * Run: npx tsx src/lib/locationShare/runLocationShareClientFixtures.ts
 */

import {
  positionIsFresh,
  readBrowserFix,
} from "./readBrowserFix";
import { googleMapsEmbedUrl, googleMapsSearchUrl } from "./mapsUrls";
import { fitLiveMapView, liveMapLabelSides, liveMapPinOffset } from "./liveMapView";
import {
  accuracyImproved,
  browserFixMoved,
  browserFixWorthPosting,
  isCoarseFix,
  liveMapPinMoved,
} from "./acceptBrowserFix";

type Check = { name: string; ok: boolean; detail: string };

function eq(name: string, actual: unknown, expected: unknown): Check {
  const ok = actual === expected;
  return {
    name,
    ok,
    detail: ok ? String(actual) : `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  };
}

function fakePos(lat: number, lng: number, timestamp: number): GeolocationPosition {
  return {
    timestamp,
    coords: {
      latitude: lat,
      longitude: lng,
      accuracy: 8,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
      toJSON() {
        return this;
      },
    },
    toJSON() {
      return this;
    },
  } as GeolocationPosition;
}

async function main() {
  const checks: Check[] = [];
  const now = 1_000_000;

  checks.push(eq("fresh timestamp accepted", positionIsFresh({ timestamp: now - 3000 }, now), true));
  checks.push(eq("cached first fix rejected", positionIsFresh({ timestamp: now - 45000 }, now), false));

  const hung = {
    getCurrentPosition() {
      // iPhone Safari can ignore timeout and never call back.
    },
  };
  const hungStarted = Date.now();
  const hungResult = await readBrowserFix(hung, {
    enableHighAccuracy: true,
    timeoutMs: 40,
  });
  checks.push(eq("hung Safari read returns", hungResult, null));
  checks.push(eq("hung Safari read finishes quickly", Date.now() - hungStarted < 1000, true));

  const succeeding = {
    getCurrentPosition(success: (pos: GeolocationPosition) => void) {
      success(fakePos(-35.0991, 147.13328, Date.now()));
    },
  };
  const first = await readBrowserFix(succeeding, { enableHighAccuracy: true, timeoutMs: 200 });
  checks.push(eq("successful read keeps latitude", first?.coords.latitude, -35.0991));

  let calls = 0;
  const moves = {
    getCurrentPosition(success: (pos: GeolocationPosition) => void) {
      calls += 1;
      if (calls === 1) success(fakePos(-35.0991, 147.13328, Date.now()));
      else success(fakePos(-35.1082, 147.1411, Date.now()));
    },
  };
  const a = await readBrowserFix(moves, { enableHighAccuracy: true, timeoutMs: 200 });
  const b = await readBrowserFix(moves, { enableHighAccuracy: true, timeoutMs: 200 });
  checks.push(eq("second read can move", a?.coords.latitude !== b?.coords.latitude, true));

  const failing = {
    getCurrentPosition(
      _success: (pos: GeolocationPosition) => void,
      error?: (err: GeolocationPositionError) => void
    ) {
      error?.({
        code: 3,
        message: "timeout",
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      } as GeolocationPositionError);
    },
  };
  const failed = await readBrowserFix(failing, { enableHighAccuracy: true, timeoutMs: 200 });
  checks.push(eq("error callback returns null", failed, null));

  const pin = googleMapsSearchUrl(-35.0991, 147.13328);
  checks.push(eq("pin url uses official Maps search", pin.startsWith("https://www.google.com/maps/search/?api=1&query="), true));
  checks.push(eq("pin url keeps driver coordinates", pin.includes(encodeURIComponent("-35.0991,147.13328")), true));
  checks.push(eq("embed url stays on Google Maps", googleMapsEmbedUrl(-35.0991, 147.13328).includes("output=embed"), true));

  const origin = { lat: -35.0991, lng: 147.13328 };
  const same = { lat: -35.0991, lng: 147.13328 };
  const movedPoint = { lat: -35.1082, lng: 147.1411 };
  checks.push(eq("first browser fix is kept", browserFixMoved(null, origin), true));
  checks.push(eq("repeated cached point is not movement", browserFixMoved(origin, same), false));
  checks.push(eq("later different point is movement", browserFixMoved(origin, movedPoint), true));
  checks.push(eq("live map pin stays put for the same point", liveMapPinMoved(origin, same), false));
  checks.push(eq("live map pin moves after a real truck move", liveMapPinMoved(origin, movedPoint), true));
  const jitter = { lat: origin.lat + 0.00001, lng: origin.lng };
  checks.push(eq("live map pin ignores metre-level GPS jitter", liveMapPinMoved(origin, jitter), false));
  const wagga = { lat: -34.78, lng: 147.18 };
  const sydney = { lat: -33.8688, lng: 151.2093 };
  const onePinView = fitLiveMapView([wagga], 360, 320);
  checks.push(eq("one live map pin stays zoomed in", onePinView.zoom, 16));
  const twoPinView = fitLiveMapView([wagga, sydney], 360, 320);
  checks.push(eq("two far pins zoom out to fit one card", twoPinView.zoom < 10, true));
  const waggaOffset = liveMapPinOffset(wagga, twoPinView, 360, 320);
  const sydneyOffset = liveMapPinOffset(sydney, twoPinView, 360, 320);
  checks.push(eq("both pins land inside the same map card", waggaOffset.left > 0 && waggaOffset.left < 360 && sydneyOffset.left > 0 && sydneyOffset.left < 360, true));
  checks.push(eq("the two pins are not stacked on one point", Math.abs(waggaOffset.left - sydneyOffset.left) > 20, true));
  const closeA = { lat: -35.108, lng: 147.359 };
  const closeB = { lat: -35.10805, lng: 147.35904 };
  const closeView = fitLiveMapView([closeA, closeB], 360, 320);
  const closeSides = liveMapLabelSides([closeA, closeB], closeView, 360, 320);
  checks.push(eq("nearby phones keep separate name sides", closeSides[0] !== closeSides[1], true));
  checks.push(eq("2000 m Android grid is coarse", isCoarseFix(2000), true));
  checks.push(eq("GPS accuracy is not coarse", isCoarseFix(12), false));
  checks.push(eq("precise GPS replaces a coarse point", accuracyImproved(2000, 12), true));
  checks.push(eq("small accuracy change is not an upgrade", accuracyImproved(8, 7), false));
  const coarse = { lat: -35.11711711711712, lng: 147.34202819806308, accuracy: 2000 };
  const preciseNearby = { lat: -35.11712, lng: 147.34203, accuracy: 10 };
  checks.push(
    eq(
      "better accuracy is posted even without much movement",
      browserFixWorthPosting(coarse, preciseNearby, now, now + 1000),
      true
    )
  );
  checks.push(
    eq(
      "same coarse point is posted again as a heartbeat",
      browserFixWorthPosting(coarse, coarse, now, now + 8000),
      true
    )
  );
  checks.push(
    eq(
      "unsent first fix retries as a heartbeat",
      browserFixWorthPosting(preciseNearby, preciseNearby, 0, now + 8000),
      true
    )
  );

  const failedChecks = checks.filter((check) => !check.ok);
  for (const check of checks) {
    console.log(`${check.ok ? "ok" : "FAIL"} ${check.name} (${check.detail})`);
  }
  if (failedChecks.length) process.exitCode = 1;
}

void main();
