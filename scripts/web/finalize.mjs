// Turns Expo's web export into an installable "Add to Home Screen" app:
// iPhone/Android app meta tags, icons, manifest, a branded first paint, and
// Safari fixes (no zoom on text boxes, no page bounce, notch-safe layout).
// Usage: node scripts/web/finalize.mjs apps/mobile/dist
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const dist = process.argv[2];
if (!dist) throw new Error("Usage: finalize.mjs <dist folder>");
const file = join(dist, "index.html");
let html = await readFile(file, "utf8");

const replaceOnce = (pattern, value) => {
  if (!pattern.test(html)) throw new Error("finalize: not found " + pattern);
  html = html.replace(pattern, value);
};

replaceOnce(
  /<meta name="viewport"[^>]*\/>/,
  // viewport-fit=cover: draw under the notch/Dynamic Island and use safe areas.
  // maximum-scale=1: stop Safari zooming in when a text box is tapped.
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1" />',
);
replaceOnce(
  /<meta name="theme-color"[^>]*>/,
  '<meta name="theme-color" content="#FFFFFF">',
);
replaceOnce(/<meta httpEquiv="X-UA-Compatible"[^>]*\/>\n?/, "");
replaceOnce(/<link rel="icon" href="\/favicon.ico"\/>/, "");

const head = `
    <meta name="description" content="Premium car wash at your parking bay in Dubai." />
    <meta name="application-name" content="BayWash" />
    <meta name="apple-mobile-web-app-title" content="BayWash" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="format-detection" content="telephone=no" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
    <link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png" />
    <link rel="preconnect" href="https://tiles.openfreemap.org" crossorigin />
    <style id="baywash-app">
      html, body { background: #FFFFFF; overscroll-behavior: none; }
      body { -webkit-tap-highlight-color: transparent; -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
      /* Safari zooms into text boxes under 16px; keep every field at 16px+. */
      input, textarea, select { font-size: max(16px, 1em) !important; }
      /* Safari draws its own blue focus ring and inner shadow on text boxes;
         the app already highlights the active field in brand teal. */
      #root input, #root textarea {
        outline: none !important; box-shadow: none !important;
        -webkit-appearance: none; appearance: none; border-radius: 0;
        background-clip: padding-box; caret-color: #005F60;
      }
      /* No blue ring on buttons after a tap (keyboard users still get one). */
      #root [tabindex]:focus:not(:focus-visible) { outline: none; }
      /* Safari's autofill tint (yellow/blue) on saved values. */
      #root input:-webkit-autofill {
        -webkit-box-shadow: 0 0 0 1000px #FFFFFF inset !important;
        -webkit-text-fill-color: #18383D !important;
      }
      /* Long-press menus and text selection feel like a web page, not an app. */
      #root, #root * { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
      #root input, #root textarea { -webkit-user-select: text; user-select: text; }
      /* Branded first paint while the app loads. */
      #boot { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; background: #FFFFFF; }
      #boot img { width: 88px; height: 88px; border-radius: 22px; animation: boot 1.4s ease-in-out infinite; }
      @keyframes boot { 0%,100% { opacity: .55; transform: scale(.96) } 50% { opacity: 1; transform: scale(1) } }
      @media (prefers-reduced-motion: reduce) { #boot img { animation: none; } }
    </style>`;
replaceOnce(/<\/title>/, "</title>" + head);
replaceOnce(
  /<div id="root"><\/div>/,
  '<div id="root"><div id="boot"><img src="/icons/icon-192.png" alt="BayWash" /></div></div>',
);

await writeFile(file, html);

// The map's background worker (see MapCanvas.web.tsx).
const require = createRequire(join(process.cwd(), "package.json"));
const worker = require.resolve("maplibre-gl/dist/maplibre-gl-worker.mjs");
await mkdir(join(dist, "vendor"), { recursive: true });
await copyFile(worker, join(dist, "vendor", "maplibre-gl-worker.js"));
console.log("finalize: index.html ready");
