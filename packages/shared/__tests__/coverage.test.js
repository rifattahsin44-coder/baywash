const {
  coverageAreas,
  coveringArea,
  distanceKm,
  areaById,
  dubaiCenter,
} = require("../src/coverage");

test("distance between two known points", () => {
  const marina = areaById("marina");
  const bay = areaById("business-bay");
  const d = distanceKm(marina, bay);
  expect(d).toBeGreaterThan(16);
  expect(d).toBeLessThan(18.5);
  expect(distanceKm(marina, marina)).toBe(0);
});

test("a point at a community centre is covered by it", () => {
  for (const area of coverageAreas) expect(coveringArea(area).id).toBe(area.id);
});

test("points outside every area are not covered", () => {
  expect(coveringArea({ latitude: 24.4539, longitude: 54.3773 })).toBeNull();
  expect(coveringArea({ latitude: 25.2711, longitude: 55.3075 })).toBeNull();
  expect(dubaiCenter.latitude).toBeGreaterThan(25);
});

test("the nearest area wins where two overlap", () => {
  const areas = [
    { id: "a", latitude: 25, longitude: 55, radiusKm: 5 },
    { id: "b", latitude: 25.02, longitude: 55, radiusKm: 5 },
  ];
  expect(coveringArea({ latitude: 25.018, longitude: 55 }, areas).id).toBe("b");
});

test("unknown ids have no area", () => expect(areaById("nope")).toBeNull());
