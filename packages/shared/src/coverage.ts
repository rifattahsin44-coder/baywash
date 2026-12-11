// Where BayWash works: an approximate centre and radius for each community
// in the staging catalogue. The owner should confirm the real boundaries.

export type LatLng = { latitude: number; longitude: number };
export type CoverageArea = LatLng & { id: string; radiusKm: number };

export const dubaiCenter: LatLng = { latitude: 25.12, longitude: 55.25 };

export const coverageAreas: readonly CoverageArea[] = [
  { id: "marina", latitude: 25.0805, longitude: 55.1403, radiusKm: 2.2 },
  { id: "jvc", latitude: 25.0605, longitude: 55.2095, radiusKm: 1.8 },
  { id: "hills", latitude: 25.1036, longitude: 55.2433, radiusKm: 2.3 },
  { id: "ranches", latitude: 25.0473, longitude: 55.2722, radiusKm: 2.2 },
  { id: "business-bay", latitude: 25.1857, longitude: 55.2656, radiusKm: 1.8 },
  { id: "silicon-oasis", latitude: 25.1218, longitude: 55.3803, radiusKm: 2.3 },
  { id: "motor-city", latitude: 25.0457, longitude: 55.2384, radiusKm: 1.3 },
  { id: "damac", latitude: 25.0262, longitude: 55.2497, radiusKm: 2.2 },
];

/** Great-circle distance in kilometres. */
export function distanceKm(a: LatLng, b: LatLng) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLng = (b.longitude - a.longitude) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The covered community a point falls in, nearest first, or null. */
export function coveringArea(point: LatLng, areas = coverageAreas) {
  let best: CoverageArea | null = null;
  let bestDistance = Infinity;
  for (const area of areas) {
    const d = distanceKm(point, area);
    if (d <= area.radiusKm && d < bestDistance) {
      best = area;
      bestDistance = d;
    }
  }
  return best;
}

export function areaById(id: string) {
  return coverageAreas.find((a) => a.id === id) ?? null;
}
