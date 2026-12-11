const { readPreferences, isDark } = require("../src/preferences");
test.each([
  [null, "ar-AE", "ar"],
  ["bad json", null, "en"],
  ["null", "en", "en"],
  ["3", "fr", "en"],
])("recovers %p on %p", (raw, device, expected) => {
  expect(readPreferences(raw, device)).toEqual({
    language: expected,
    theme: "system",
  });
});
test.each([
  ["ar", "light"],
  ["en", "dark"],
  ["ar", "system"],
])("restores %s / %s", (language, theme) => {
  expect(readPreferences(JSON.stringify({ language, theme }), null)).toEqual({
    language,
    theme,
  });
});
test.each(["{}", '{"language":"xx","theme":"blue"}'])(
  "falls back per field for %s",
  (raw) =>
    expect(readPreferences(raw, "ar")).toEqual({
      language: "ar",
      theme: "system",
    }),
);
test.each([
  ["system", "dark", true],
  ["system", null, false],
  ["dark", "light", true],
  ["light", "dark", false],
])("resolves %s on %s", (theme, system, result) =>
  expect(isDark(theme, system)).toBe(result),
);
