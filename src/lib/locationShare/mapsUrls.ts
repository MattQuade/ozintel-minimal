/** Google Maps links for the sharing phone's pin. */

export function googleMapsSearchUrl(lat: number, lng: number): string {
  const query = encodeURIComponent(`${lat},${lng}`);
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export function googleMapsEmbedUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat},${lng}&z=16&output=embed`;
}

/** Driving directions through a sampled set of logged points. */
export function googleMapsRouteUrl(
  points: Array<{ lat: number; lng: number }>
): string {
  if (points.length === 0) return "https://www.google.com/maps";
  if (points.length === 1) return googleMapsSearchUrl(points[0].lat, points[0].lng);
  const sampled = sampleRoutePoints(points, 10);
  const origin = sampled[0];
  const destination = sampled[sampled.length - 1];
  const waypoints = sampled.slice(1, -1);
  const params = new URLSearchParams({
    api: "1",
    origin: `${origin.lat},${origin.lng}`,
    destination: `${destination.lat},${destination.lng}`,
    travelmode: "driving",
  });
  if (waypoints.length > 0) {
    params.set(
      "waypoints",
      waypoints.map((point) => `${point.lat},${point.lng}`).join("|")
    );
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function sampleRoutePoints<T>(points: T[], maxPoints: number): T[] {
  if (points.length <= maxPoints) return points;
  const sampled: T[] = [points[0]];
  const inner = maxPoints - 2;
  for (let i = 1; i <= inner; i += 1) {
    const index = Math.round((i * (points.length - 1)) / (inner + 1));
    sampled.push(points[index]);
  }
  sampled.push(points[points.length - 1]);
  return sampled;
}
