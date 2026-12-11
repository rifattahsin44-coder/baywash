const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { palettes } = require("../src/palette");
function luminance(hex) {
  const channels = hex
    .slice(1)
    .match(/../g)
    .map((c) => parseInt(c, 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
test.each(Object.entries(palettes))("%s readable foregrounds", (name, p) => {
  for (const foreground of [p.text, p.secondary, p.accent])
    for (const background of [p.background, p.surface, p.selected]) {
      const pair = [luminance(foreground), luminance(background)].sort(
        (a, b) => b - a,
      );
      expect((pair[0] + 0.05) / (pair[1] + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
});
const ratio = (a, b) => {
  const pair = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (pair[0] + 0.05) / (pair[1] + 0.05);
};
test.each(Object.entries(palettes))("%s buttons and controls", (name, p) => {
  expect(ratio(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5);
  for (const background of [p.background, p.surface])
    expect(ratio(p.border, background)).toBeGreaterThanOrEqual(3);
});
test("official palette is locked", () => {
  expect(require("../src/palette").brandColors).toEqual({
    white: "#FFFFFF",
    softWhite: "#F5F8F8",
    petrol: "#005F60",
    tidal: "#3FA7A4",
    ink: "#18383D",
  });
});
test.each([
  "icon.png",
  "adaptive-icon.png",
  "adaptive-monochrome.png",
  "splash-icon.png",
])("%s launcher artwork snapshot", (file) => {
  const bytes = fs.readFileSync(path.resolve("apps/mobile/assets", file));
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([
    1024, 1024,
  ]);
  expect(createHash("sha256").update(bytes).digest("hex")).toMatchSnapshot();
});
