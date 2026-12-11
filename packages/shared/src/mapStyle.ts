// BayWash map look, built on OpenFreeMap's free "Positron" base map (light,
// calm, OpenStreetMap data, no API key, no account, no usage fees).
// We download the base style once and tint it in brand colours.

export const baseStyleUrl = "https://tiles.openfreemap.org/styles/positron";

type StyleLayer = {
  id: string;
  type: string;
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
};
type Style = { layers?: StyleLayer[] } & Record<string, unknown>;

const tint = {
  land: "#F5F8F8",
  water: "#C4E2E0",
  park: "#E3EFE9",
  label: "#4A6266",
  waterLabel: "#3A7F7D",
};

/** Returns a copy of the base style recoloured for BayWash. */
export function brandStyle<T extends Style>(base: T): T {
  const layers = (base.layers ?? []).map((layer) => {
    const id = layer.id.toLowerCase();
    const paint = { ...(layer.paint ?? {}) };
    if (layer.type === "background") paint["background-color"] = tint.land;
    else if (layer.type === "fill" && id.includes("water"))
      paint["fill-color"] = tint.water;
    else if (layer.type === "line" && id.includes("waterway"))
      paint["line-color"] = tint.water;
    else if (
      layer.type === "fill" &&
      (id.includes("park") || id.includes("grass") || id.includes("wood"))
    )
      paint["fill-color"] = tint.park;
    else if (layer.type === "symbol" && id.startsWith("water"))
      paint["text-color"] = tint.waterLabel;
    else if (
      layer.type === "symbol" &&
      (id.startsWith("label") || id.includes("place"))
    )
      paint["text-color"] = tint.label;
    // Shop, transit and road-number icons add noise; the pin is the hero.
    const hide =
      layer.type === "symbol" &&
      (id.startsWith("poi") ||
        id.includes("transit") ||
        id.includes("rail") ||
        id.includes("shield"));
    return {
      ...layer,
      paint,
      ...(hide
        ? { layout: { ...(layer.layout ?? {}), visibility: "none" } }
        : {}),
    };
  });
  return { ...base, layers };
}

/** A circle as a closed polygon ring, for drawing service areas. */
export function circleRing(
  longitude: number,
  latitude: number,
  radiusKm: number,
  steps = 64,
): [number, number][] {
  const ring: [number, number][] = [];
  const dLat = radiusKm / 110.574;
  const dLng = radiusKm / (111.32 * Math.cos((latitude * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    ring.push([longitude + dLng * Math.cos(a), latitude + dLat * Math.sin(a)]);
  }
  return ring;
}
