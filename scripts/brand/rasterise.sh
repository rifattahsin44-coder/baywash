#!/usr/bin/env sh
# Renders the app's launcher, adaptive and splash PNGs from the SVG masters.
# Needs rsvg-convert (librsvg). Run from the repository root.
set -eu
B=apps/mobile/assets/brand
A=apps/mobile/assets
rsvg-convert -w 1024 -h 1024 "$B/icon.svg" -o "$A/icon.png"
rsvg-convert -w 1024 -h 1024 "$B/adaptive-foreground.svg" -o "$A/adaptive-icon.png"
rsvg-convert -w 1024 -h 1024 "$B/adaptive-monochrome.svg" -o "$A/adaptive-monochrome.png"
rsvg-convert -w 1024 -h 1024 "$B/splash-icon.svg" -o "$A/splash-icon.png"
# In-app logo lockups at 3x for a 40-point-tall display.
rsvg-convert -h 120 "$B/baywash-logo.svg" -o "$A/brand/logo.png"
rsvg-convert -h 120 "$B/baywash-logo-white.svg" -o "$A/brand/logo-white.png"
