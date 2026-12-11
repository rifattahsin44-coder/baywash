"""Original procedural hero artwork: water droplets on wet Deep Petrol Teal paint.

It stands in until licensed premium photography is supplied (docs/BRAND.md, rule 2).
Usage: python3 scripts/brand/hero-art.py <output.jpg>   (needs numpy, Pillow, cairocffi)
"""
import math
import random
import sys

import cairocffi as cairo
import numpy as np
from PIL import Image

W, H = 1080, 1560
rng = random.Random(1972)

# Paint: a curved body panel reflecting a bright sky at the top, falling into deep petrol.
y = np.linspace(0, 1, H)[:, None]
x = np.linspace(0, 1, W)[None, :]
curve = y + 0.18 * np.sin(x * math.pi * 0.9 + 0.4) - 0.12 * x
sky = np.array([164, 214, 216]) / 255
mid = np.array([0, 95, 96]) / 255
deep = np.array([2, 33, 37]) / 255
t = np.clip(curve / 0.62, 0, 1)[..., None]
paint = np.where(t < 0.35, sky + (mid - sky) * (t / 0.35), mid + (deep - mid) * ((t - 0.35) / 0.65))
# Specular sweep and a crisp body line give the gloss.
sweep = np.exp(-(((y - 0.30) - 0.55 * (x - 0.15)) ** 2) / 0.0045)
crease = np.exp(-(((y - 0.47) - 0.22 * (x - 0.5) ** 2) ** 2) / 0.00002)
paint = paint + 0.28 * sweep[..., None] + 0.16 * crease[..., None]
paint = np.clip(paint, 0, 1)
base = (paint * 255).astype(np.uint8)

surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
ctx = cairo.Context(surface)
rgba = np.dstack([base[..., 2], base[..., 1], base[..., 0], np.full((H, W), 255, np.uint8)])
buf = surface.get_data()
np.frombuffer(buf, np.uint8)[:] = rgba.reshape(-1)
surface.mark_dirty()


def drop(cx, cy, r, squash):
    shade = base[min(H - 1, int(cy)), min(W - 1, int(cx))] / 255
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(1, squash)
    # Contact shadow.
    ctx.save()
    ctx.translate(r * 0.12, r * 0.22)
    ctx.arc(0, 0, r * 1.02, 0, 2 * math.pi)
    ctx.set_source_rgba(0, 0.06, 0.07, 0.35)
    ctx.fill()
    ctx.restore()
    # Refracting body: dark at the top, light at the bottom, the reverse of the paint.
    g = cairo.LinearGradient(0, -r, 0, r)
    g.add_color_stop_rgba(0, *(shade * 0.45), 1)
    g.add_color_stop_rgba(1, *np.clip(shade * 1.35 + 0.08, 0, 1), 1)
    ctx.arc(0, 0, r, 0, 2 * math.pi)
    ctx.set_source(g)
    ctx.fill_preserve()
    ctx.set_line_width(max(0.8, r * 0.08))
    ctx.set_source_rgba(0, 0.08, 0.1, 0.45)
    ctx.stroke()
    # Specular highlight and bottom caustic.
    ctx.arc(-r * 0.32, -r * 0.38, r * 0.26, 0, 2 * math.pi)
    ctx.set_source_rgba(1, 1, 1, 0.92)
    ctx.fill()
    ctx.set_line_width(max(0.6, r * 0.12))
    ctx.arc(0, 0, r * 0.72, math.radians(25), math.radians(120))
    ctx.set_source_rgba(1, 1, 1, 0.35)
    ctx.stroke()
    ctx.restore()


drops = []
for _ in range(1500):
    r = rng.choice([rng.uniform(2, 5)] * 6 + [rng.uniform(5, 11)] * 3 + [rng.uniform(11, 24)])
    drops.append((rng.uniform(0, W), rng.uniform(0, H * 0.98), r, rng.uniform(0.82, 1.0)))
drops.sort(key=lambda d: d[2])
for cx, cy, r, squash in drops:
    drop(cx, cy, r, squash)

# Darken the lower part so white text placed there stays readable.
fade = cairo.LinearGradient(0, H * 0.52, 0, H)
fade.add_color_stop_rgba(0, 0.01, 0.10, 0.11, 0)
fade.add_color_stop_rgba(1, 0.01, 0.10, 0.11, 0.88)
ctx.rectangle(0, 0, W, H)
ctx.set_source(fade)
ctx.fill()

arr = np.frombuffer(surface.get_data(), np.uint8).reshape(H, W, 4)
Image.fromarray(arr[..., [2, 1, 0]]).save(sys.argv[1], quality=84, optimize=False, progressive=True)
