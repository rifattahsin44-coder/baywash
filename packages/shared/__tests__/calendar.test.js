const c = require("../src/calendar");

test("months start on Monday and Friday is the fifth column", () => {
  const cells = c.monthCells("2026-12");
  expect(cells.length % 7).toBe(0);
  // 1 December 2026 is a Tuesday.
  expect(cells[0]).toBeNull();
  expect(cells[1]).toBe("2026-12-01");
  // 4 December 2026 is a Friday: column index 4.
  expect(cells.indexOf("2026-12-04") % 7).toBe(4);
  expect(cells.filter(Boolean)).toHaveLength(31);
  expect(c.monthCells("2024-01")[0]).toBe("2024-01-01");
  expect(c.monthCells("2026-02").filter(Boolean)).toHaveLength(28);
});

test("months between two days, across a year end", () => {
  expect(c.monthsBetween("2026-12-12", "2027-01-11")).toEqual([
    "2026-12",
    "2027-01",
  ]);
  expect(c.monthsBetween("2026-12-01", "2026-12-31")).toEqual(["2026-12"]);
});

test("Dubai date rolls over at 20:00 UTC", () => {
  expect(c.dubaiDate(0, Date.parse("2026-12-12T19:59:00Z"))).toBe("2026-12-12");
  expect(c.dubaiDate(0, Date.parse("2026-12-12T20:00:00Z"))).toBe("2026-12-13");
  expect(c.dubaiDate(1, Date.parse("2026-12-31T21:00:00Z"))).toBe("2027-01-02");
});

test("Dubai clock times", () => {
  expect(c.dubaiMinutes("2026-12-12T04:00:00Z")).toBe(480);
  expect(c.dubaiMinutes("2026-12-12T17:30:00+00:00")).toBe(1290);
  expect(c.hhmm(480)).toBe("08:00");
  expect(c.hhmm(1290 + 45)).toBe("22:15");
  expect(c.isoDay(c.parseDay("2026-03-09"))).toBe("2026-03-09");
});
