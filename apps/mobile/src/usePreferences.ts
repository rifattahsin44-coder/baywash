import { useState } from "react";
import { useColorScheme } from "react-native";
import { getLocales } from "expo-localization";
import Storage from "expo-sqlite/kv-store";
import { isDark, readPreferences, type Preferences } from "@baywash/shared";
import { i18n } from "@/translations";

const key = "preferences.v1";

function load() {
  const device = getLocales()[0]?.languageCode ?? null;
  try {
    return {
      preferences: readPreferences(Storage.getItemSync(key), device),
      error: null,
    };
  } catch {
    return {
      preferences: readPreferences(null, device),
      error: "readError" as const,
    };
  }
}

type State =
  ReturnType<typeof load> | { preferences: Preferences; error: "writeError" };

/** Saved language and appearance, with the derived theme, direction and translator. */
export function usePreferences() {
  const [state, setState] = useState<State>(load);
  const [pending, setPending] = useState<Preferences | null>(null);
  const { preferences, error } = state;
  const dark = isDark(preferences.theme, useColorScheme());
  const rtl = preferences.language === "ar";
  function save(next: Preferences) {
    try {
      Storage.setItemSync(key, JSON.stringify(next));
      setState({ preferences: next, error: null });
      setPending(null);
    } catch {
      setPending(next);
      setState({ preferences, error: "writeError" });
    }
  }
  function retry() {
    if (pending) save(pending);
    else setState(load());
  }
  return {
    preferences,
    error,
    dark,
    rtl,
    t: i18n.getFixedT(preferences.language),
    save,
    retry,
  };
}

export type PreferencesApi = ReturnType<typeof usePreferences>;
