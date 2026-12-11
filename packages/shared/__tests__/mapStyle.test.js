const { brandStyle, circleRing, baseStyleUrl } = require("../src/mapStyle");
const { distanceKm } = require("../src/coverage");

const base = {
  version: 8,
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#fff" },
    },
    { id: "water", type: "fill", paint: { "fill-color": "#00f" } },
    { id: "waterway", type: "line" },
    { id: "park", type: "fill" },
    { id: "landcover_wood", type: "fill" },
    { id: "place_city", type: "symbol" },
    { id: "label_town", type: "symbol" },
    { id: "water_name_point_label", type: "symbol" },
    { id: "highway-shield-non-us", type: "symbol" },
    { id: "poi_r1", type: "symbol", layout: { "text-field": "x" } },
    { id: "road_transit_rail", type: "symbol" },
    { id: "highway_name", type: "symbol" },
    { id: "building", type: "fill", paint: { "fill-color": "#eee" } },
  ],
};

test("recolours land, water, parks and place labels", () => {
  const out = brandStyle(base);
  const by = (id) => out.layers.find((l) => l.id === id);
  expect(by("background").paint["background-color"]).toBe("#F5F8F8");
  expect(by("water").paint["fill-color"]).toBe("#C4E2E0");
  expect(by("waterway").paint["line-color"]).toBe("#C4E2E0");
  expect(by("park").paint["fill-color"]).toBe("#E3EFE9");
  expect(by("landcover_wood").paint["fill-color"]).toBe("#E3EFE9");
  expect(by("place_city").paint["text-color"]).toBe("#4A6266");
  expect(by("label_town").paint["text-color"]).toBe("#4A6266");
  expect(by("water_name_point_label").paint["text-color"]).toBe("#3A7F7D");
  expect(by("building").paint["fill-color"]).toBe("#eee");
});

test("hides shop and transit icons but keeps road names", () => {
  const out = brandStyle(base);
  const by = (id) => out.layers.find((l) => l.id === id);
  expect(by("poi_r1").layout).toEqual({
    "text-field": "x",
    visibility: "none",
  });
  expect(by("road_transit_rail").layout.visibility).toBe("none");
  expect(by("highway-shield-non-us").layout.visibility).toBe("none");
  expect(by("highway_name").layout).toBeUndefined();
});

test("does not change the original style", () => {
  brandStyle(base);
  expect(base.layers[1].paint["fill-color"]).toBe("#00f");
  expect(brandStyle({ version: 8 }).layers).toEqual([]);
});

test("circle rings are closed and the right size", () => {
  const ring = circleRing(55.14, 25.08, 2, 32);
  expect(ring).toHaveLength(33);
  expect(ring[0]).toEqual(ring[32]);
  for (const [longitude, latitude] of ring) {
    const d = distanceKm(
      { latitude: 25.08, longitude: 55.14 },
      { latitude, longitude },
    );
    expect(d).toBeGreaterThan(1.97);
    expect(d).toBeLessThan(2.03);
  }
  expect(circleRing(0, 0, 1)).toHaveLength(65);
  expect(baseStyleUrl).toMatch(/^https:\/\/tiles\.openfreemap\.org\//);
});
