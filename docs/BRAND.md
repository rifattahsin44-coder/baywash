# BayWash brand

Approved by the owner on 12 December 2026. Treat these as fixed unless the owner changes them.

## Logo

Concept 1A, "Signature Wave B, Bold Wave": a solid B with one bold wave cut through it.

| Use                                                | File                                                                                            |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Symbol, Deep Petrol Teal (primary)                 | `apps/mobile/assets/brand/baywash-symbol.svg`                                                   |
| Symbol, white (on teal or photos)                  | `apps/mobile/assets/brand/baywash-symbol-white.svg`                                             |
| Horizontal lockup, Deep Petrol Teal (primary logo) | `apps/mobile/assets/brand/baywash-logo.svg`                                                     |
| Horizontal lockup, white                           | `apps/mobile/assets/brand/baywash-logo-white.svg`                                               |
| App icon: white symbol on Deep Petrol Teal         | `apps/mobile/assets/icon.png`, Android adaptive `adaptive-icon.png` + `adaptive-monochrome.png` |
| Splash: Deep Petrol Teal symbol on white           | `apps/mobile/assets/splash-icon.png`                                                            |

The wave is a true cut-out, so the mark works on any background. The wordmark is Outfit SemiBold, converted to outlines. Regenerate every file from one geometry with `scripts/brand/generate-logo.mjs`, then `scripts/brand/rasterise.sh`.

Keep clear space of at least half the symbol's width around the logo. Do not recolour, outline, stretch or add effects to it.

## Colour

| Name             | Hex       | Role                         |
| ---------------- | --------- | ---------------------------- |
| Pure White       | `#FFFFFF` | Main backgrounds             |
| Soft White       | `#F5F8F8` | Cards and secondary surfaces |
| Deep Petrol Teal | `#005F60` | Primary buttons and branding |
| Tidal Teal       | `#3FA7A4` | Accents and highlights       |
| Dark Typography  | `#18383D` | Headings and text            |

Contrast: white on Deep Petrol Teal is 7.5:1 and Dark Typography on white is above 12:1, so both are safe for text. Tidal Teal on white is about 2.9:1, so it is never used for text or as the only signal of a state; it stays an accent beside a stronger cue.

## Design rules

1. White-first: bright, spacious and uncluttered screens.
2. Premium photography: wet cars, water droplets, reflections and professional detailing. Use owned or properly licensed photos only.
3. Consistent branding: the same logo, colours, typography and design language across the customer, washer and admin experiences.

## Landing photo

`apps/mobile/assets/images/hero.jpg` is the owner-supplied image (generated in ChatGPT, December 2026; unbranded car). It is the top 841 × 1040 px of the original, with a light shade at the top (behind the logo and buttons) and a petrol fade at the bottom (behind the headline). The earlier procedural artwork from `scripts/brand/hero-art.py` is no longer used.
