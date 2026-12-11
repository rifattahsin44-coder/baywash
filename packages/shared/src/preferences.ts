export const languages = ["en", "ar"] as const;
export const themes = ["system", "light", "dark"] as const;
export type Language = (typeof languages)[number];
export type Theme = (typeof themes)[number];
export type Preferences = { language: Language; theme: Theme };
export function readPreferences(
  raw: string | null,
  deviceLanguage: string | null,
): Preferences {
  const fallback: Preferences = {
    language: deviceLanguage?.split("-")[0] === "ar" ? "ar" : "en",
    // White-first: the light theme is the default; dark is opt-in.
    theme: "light",
  };
  if (!raw) return fallback;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object") return fallback;
    return {
      language:
        "language" in data && (data.language === "en" || data.language === "ar")
          ? data.language
          : fallback.language,
      theme:
        "theme" in data &&
        (data.theme === "dark" ||
          data.theme === "light" ||
          data.theme === "system")
          ? data.theme
          : fallback.theme,
    };
  } catch {
    return fallback;
  }
}
export function isDark(theme: Theme, system: string | null | undefined) {
  return theme === "dark" || (theme === "system" && system === "dark");
}
