// Generates the official BayWash 1A "Bold Wave" logo files from one geometry.
// Usage (from a scratch folder with opentype.js@1 and @fontsource/outfit installed):
//   node <repo>/scripts/brand/generate-logo.mjs <repo> <path-to-outfit-latin-600-normal.woff>
// Then rasterise the SVGs with scripts/brand/rasterise.sh.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(path.join(process.cwd(), "package.json"));
const opentype = require("opentype.js");

const [repo, fontFile] = process.argv.slice(2);
if (!repo || !fontFile)
  throw new Error("usage: generate-logo.mjs <repo> <outfit-600.woff>");

export const BRAND = {
  white: "#FFFFFF",
  softWhite: "#F5F8F8",
  petrol: "#005F60",
  tidal: "#3FA7A4",
  ink: "#18383D",
};

// 64-unit grid. The wave is a true cut-out (mask), so the mark works on any background.
const B =
  "M14 8h20c7.7 0 13 5.2 13 12 0 4.2-2 7.6-5.2 9.6C46.4 31.6 50 36 50 42c0 8-6 14-15 14H14z";
const WAVE = "M8 41c9-8 18-8 26-2.5 6.5 4.4 12 4.4 20-2.5";
const WAVE_WIDTH = 6;

function symbolGroup(id, color, transform = "") {
  return (
    `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">` +
    `<rect width="64" height="64" fill="#fff"/>` +
    `<path d="${WAVE}" stroke="#000" stroke-width="${WAVE_WIDTH}" stroke-linecap="round" fill="none"/></mask></defs>` +
    `<g${transform ? ` transform="${transform}"` : ""}><path d="${B}" fill="${color}" mask="url(#${id})"/></g>`
  );
}

function symbolSvg(color, { size = 64, background } = {}) {
  const bg = background
    ? `<rect width="64" height="64" fill="${background}"/>`
    : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="BayWash">` +
    bg +
    symbolGroup("bw-wave", color) +
    `</svg>\n`
  );
}

// Icon art: symbol scaled about the centre of the 64 grid.
function iconSvg(color, { background, scale }) {
  const t = `translate(32 32) scale(${scale}) translate(-32 -32)`;
  const bg = background
    ? `<rect width="64" height="64" fill="${background}"/>`
    : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 64 64">` +
    bg +
    symbolGroup("bw-wave", color, t) +
    `</svg>\n`
  );
}

function wordmarkPath(fontSize, tracking) {
  const font = opentype.parse(fs.readFileSync(fontFile).buffer);
  const text = "BayWash";
  let x = 0;
  const parts = [];
  const glyphs = font.stringToGlyphs(text);
  glyphs.forEach((g, i) => {
    parts.push(g.getPath(x, 0, fontSize));
    const kern =
      i < glyphs.length - 1 ? font.getKerningValue(g, glyphs[i + 1]) : 0;
    x +=
      ((g.advanceWidth + kern) / font.unitsPerEm) * fontSize +
      (i < glyphs.length - 1 ? tracking : 0);
  });
  const d = parts.map((p) => p.toPathData(2)).join("");
  const box = parts.reduce(
    (acc, p) => {
      const b = p.getBoundingBox();
      return {
        x1: Math.min(acc.x1, b.x1),
        y1: Math.min(acc.y1, b.y1),
        x2: Math.max(acc.x2, b.x2),
        y2: Math.max(acc.y2, b.y2),
      };
    },
    { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity },
  );
  const capHeight = (font.tables.os2.sCapHeight / font.unitsPerEm) * fontSize;
  return { d, box, capHeight };
}

function lockupSvg(symbolColor, textColor) {
  // The B's body is 48 units tall; the wordmark's capitals are set to 3/4 of that.
  const probe = wordmarkPath(100, 0);
  const size = (36 / probe.capHeight) * 100;
  const wm = wordmarkPath(size, -size * 0.02);
  const gap = 14;
  const symbolRight = 52; // B's right edge on the 64 grid
  const tx = symbolRight + gap - wm.box.x1;
  const baseline = 32 + wm.capHeight / 2; // centre the caps on the symbol's centre line
  const width = Math.ceil(tx + wm.box.x2 + 8);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 4}" height="256" viewBox="0 0 ${width} 64" role="img" aria-label="BayWash">` +
    symbolGroup("bw-wave", symbolColor) +
    `<path transform="translate(${tx.toFixed(2)} ${baseline.toFixed(2)})" d="${wm.d}" fill="${textColor}"/></svg>\n`
  );
}

const out = path.join(repo, "apps/mobile/assets/brand");
fs.mkdirSync(out, { recursive: true });
const files = {
  "baywash-symbol.svg": symbolSvg(BRAND.petrol),
  "baywash-symbol-white.svg": symbolSvg(BRAND.white),
  "baywash-logo.svg": lockupSvg(BRAND.petrol, BRAND.petrol),
  "baywash-logo-white.svg": lockupSvg(BRAND.white, BRAND.white),
  // iOS / store icon: full-bleed petrol, the OS rounds the corners.
  "icon.svg": iconSvg(BRAND.white, { background: BRAND.petrol, scale: 0.82 }),
  // Android adaptive foreground: transparent, inside the 66% safe zone.
  "adaptive-foreground.svg": iconSvg(BRAND.white, { scale: 0.62 }),
  // Android 13+ themed icon (alpha only).
  "adaptive-monochrome.svg": iconSvg(BRAND.white, { scale: 0.62 }),
  // Splash: petrol mark on white.
  "splash-icon.svg": iconSvg(BRAND.petrol, { scale: 0.9 }),
};
for (const [name, svg] of Object.entries(files))
  fs.writeFileSync(path.join(out, name), svg);
console.log("wrote", Object.keys(files).join(", "));
