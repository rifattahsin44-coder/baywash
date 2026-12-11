const {
  vehicleCatalog,
  vehicleSizes,
  findMake,
  sizeFor,
  searchMakes,
  searchModels,
  formatPlate,
  parsePlate,
  vehicleColours,
  emirates,
} = require("../src/vehicles");

test("every listed model has a known size and no duplicates", () => {
  for (const make of vehicleCatalog) {
    const names = make.models.map(([name]) => name);
    expect(new Set(names).size).toBe(names.length);
    for (const [, size] of make.models) expect(vehicleSizes).toContain(size);
  }
  const makes = vehicleCatalog.map((m) => m.make);
  expect(new Set(makes).size).toBe(makes.length);
});

test.each([
  ["Toyota", "Corolla", "sedan"],
  ["toyota", "land cruiser", "large_suv"],
  ["Mercedes Benz", "GLC", "suv"],
  ["BMW", "X5", "large_suv"],
  ["Motorbike", "Scooter", "bike"],
])("%s %s is a %s", (make, model, size) =>
  expect(sizeFor(make, model)).toBe(size),
);

test("unknown cars have no size", () => {
  expect(sizeFor("Toyota", "Flying Car")).toBeNull();
  expect(sizeFor("Unknown", "Corolla")).toBeNull();
  expect(findMake("Nope")).toBeUndefined();
});

test("makes list popular brands first and motorbikes last", () => {
  const all = searchMakes("");
  expect(all[0].popular).toBe(true);
  expect(all[all.length - 1].make).toBe("Motorbike");
  expect(searchMakes("merc").map((m) => m.make)).toEqual(["Mercedes-Benz"]);
  expect(searchMakes("zzz")).toEqual([]);
});

test("models filter within a make", () => {
  expect(searchModels("BMW", "x").map(([n]) => n)).toContain("X5");
  expect(searchModels("BMW", "").length).toBe(findMake("BMW").models.length);
  expect(searchModels("Nope", "")).toEqual([]);
});

test.each([
  ["DXB", "a", " 12345 ", "DXB A 12345"],
  ["AUH", "", "7", "AUH 7"],
  ["SHJ", "3", "999", "SHJ 3 999"],
])("formats %s %s %s", (emirate, code, number, plate) =>
  expect(formatPlate(emirate, code, number)).toBe(plate),
);

test.each([
  ["DXB", "ABC", "1"],
  ["DXB", "A", ""],
  ["DXB", "A", "123456"],
  ["DXB", "A", "12a"],
])("rejects %s %s %s", (emirate, code, number) =>
  expect(formatPlate(emirate, code, number)).toBeNull(),
);

test("parses stored plates", () => {
  expect(parsePlate("DXB A 12345")).toEqual({
    emirate: emirates[0],
    code: "A",
    number: "12345",
  });
  expect(parsePlate("AUH 7").code).toBe("");
  expect(parsePlate("AUH 7").number).toBe("7");
  expect(parsePlate("AUH").number).toBe("");
  expect(parsePlate("E2E123")).toEqual({
    emirate: null,
    code: "",
    number: "E2E123",
  });
});

test("colours have unique ids and valid hex values", () => {
  expect(new Set(vehicleColours.map((c) => c.id)).size).toBe(
    vehicleColours.length,
  );
  for (const c of vehicleColours) expect(c.hex).toMatch(/^#[0-9A-F]{6}$/);
});
