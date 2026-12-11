import { useState } from "react";
import { getLocales } from "expo-localization";
import Storage from "expo-sqlite/kv-store";
import {
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  isDark,
  languages,
  readPreferences,
  themes,
  type Preferences,
} from "@baywash/shared";
import { palettes, Theme, Button } from "@baywash/ui";
import { brand } from "../brand.config";
import { i18n } from "@/translations";

import { Gallery } from "../src/Gallery";
import { Booking } from "../src/Booking";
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
export default function PreferencesScreen() {
  const [state, setState] = useState<
    ReturnType<typeof load> | { preferences: Preferences; error: "writeError" }
  >(load);
  const [gallery, setGallery] = useState(false);
  const [booking, setBooking] = useState(false);
  const [pending, setPending] = useState<Preferences | null>(null);
  const { preferences, error } = state;
  const dark = isDark(preferences.theme, useColorScheme());
  const color = palettes[dark ? "dark" : "light"];
  const rtl = preferences.language === "ar";
  const t = i18n.getFixedT(preferences.language);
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
  if (booking)
    return <Booking dark={dark} ar={rtl} close={() => setBooking(false)} />;
  if (__DEV__ && gallery)
    return (
      <Gallery
        dark={dark}
        language={preferences.language}
        close={() => setGallery(false)}
      />
    );
  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: color.background,
        direction: rtl ? "rtl" : "ltr",
      }}
    >
      <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingVertical: 32,
          gap: 24,
        }}
      >
        <Text style={{ color: color.accent, fontWeight: "700", fontSize: 18 }}>
          {brand.name}
        </Text>
        <Text
          accessibilityRole="header"
          style={{ color: color.text, fontSize: 36, fontFamily: "Bricolage" }}
        >
          {t("title")}
        </Text>
        <Theme.Provider value={dark ? "dark" : "light"}>
          <Button
            label={rtl ? "تصفح خدمات الغسيل" : "Browse wash services"}
            onPress={() => setBooking(true)}
          />
        </Theme.Provider>
        {(["language", "theme"] as const).map((group) => (
          <View key={group} style={{ gap: 8 }}>
            <Text
              accessibilityRole="header"
              style={{ fontSize: 20, fontWeight: "600", color: color.text }}
            >
              {t(group === "theme" ? "appearance" : group)}
            </Text>
            {(group === "theme" ? themes : languages).map((value) => {
              const selected = preferences[group] === value;
              return (
                <Pressable
                  key={value}
                  testID={group + "-" + value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={t(value)}
                  onPress={() => save({ ...preferences, [group]: value })}
                  style={({ pressed }) => ({
                    backgroundColor: selected ? color.selected : color.surface,
                    borderColor: selected ? color.accent : color.border,
                    borderWidth: 1,
                    borderRadius: 12,
                    minHeight: 52,
                    padding: 14,
                    opacity: pressed ? 0.75 : 1,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  })}
                >
                  <Text style={{ color: color.text, fontSize: 17, flex: 1 }}>
                    {t(value)}
                  </Text>
                  <Text
                    accessible={false}
                    style={{ color: color.accent, fontSize: 20 }}
                  >
                    {selected ? "●" : "○"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
        {error && (
          <View>
            <Text accessibilityRole="alert" style={{ color: color.text }}>
              {t(error)}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => (pending ? save(pending) : setState(load()))}
              style={{ minHeight: 48, justifyContent: "center" }}
            >
              <Text style={{ color: color.accent }}>{t("retry")}</Text>
            </Pressable>
          </View>
        )}
        {__DEV__ && (
          <Theme.Provider value={dark ? "dark" : "light"}>
            <Button label={t("gallery")} onPress={() => setGallery(true)} />
          </Theme.Provider>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
