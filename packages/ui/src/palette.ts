// Official BayWash colours (docs/BRAND.md). Light is the default, white-first look.
export const brandColors = {
  white: "#FFFFFF",
  softWhite: "#F5F8F8",
  petrol: "#005F60",
  tidal: "#3FA7A4",
  ink: "#18383D",
} as const;

export const palettes = {
  light: {
    background: brandColors.white,
    surface: brandColors.softWhite,
    text: brandColors.ink,
    secondary: "#4A6266",
    accent: brandColors.petrol,
    onAccent: brandColors.white,
    highlight: brandColors.tidal,
    selected: "#E3F1F0",
    border: "#758C8E",
    hairline: "#E1E9E9",
  },
  dark: {
    background: "#0E2326",
    surface: "#163236",
    text: brandColors.white,
    secondary: "#B7C9CA",
    accent: "#8FD6D2",
    onAccent: "#0E2326",
    highlight: brandColors.tidal,
    selected: "#1F4246",
    border: "#7E9C9E",
    hairline: "#25444A",
  },
} as const;

export type Palette = (typeof palettes)[keyof typeof palettes];
