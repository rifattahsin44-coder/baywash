import { PageScroll } from "./PageScroll";
import { Pressable, StatusBar, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { languages, themes } from "@baywash/shared";
import { Button, Theme, fonts, palettes, tokens } from "@baywash/ui";
import type { PreferencesApi } from "./usePreferences";

export function Settings({
  prefs,
  session,
  signOut,
  close,
  openGallery,
}: {
  prefs: PreferencesApi;
  session: { user: string | null; name: string };
  signOut: () => void;
  close: () => void;
  openGallery: () => void;
}) {
  const { preferences, error, dark, rtl, t, save, retry } = prefs;
  const color = palettes[dark ? "dark" : "light"];
  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: color.background,
        direction: rtl ? "rtl" : "ltr",
      }}
    >
      <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      <PageScroll
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 8,
          paddingBottom: 40,
          gap: 28,
        }}
      >
        <Pressable
          testID="settings-back"
          accessibilityRole="button"
          accessibilityLabel={t("back")}
          onPress={close}
          hitSlop={8}
          style={{
            alignSelf: "flex-start",
            minHeight: 44,
            minWidth: 44,
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              color: color.accent,
              fontFamily: fonts.semibold,
              fontSize: 17,
            }}
          >
            {rtl ? "→ " : "← "}
            {t("back")}
          </Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          style={{
            color: color.text,
            fontSize: tokens.type.title,
            fontFamily: fonts.bold,
            letterSpacing: -0.6,
          }}
        >
          {t("title")}
        </Text>
        {session.user && (
          <View style={{ gap: 10 }}>
            <Text
              accessibilityRole="header"
              style={{
                fontSize: 15,
                fontFamily: fonts.semibold,
                color: color.secondary,
                letterSpacing: 0.4,
              }}
            >
              {t("accountSection")}
            </Text>
            <View
              style={{
                backgroundColor: color.surface,
                borderRadius: tokens.radius.card,
                padding: 16,
                gap: 12,
              }}
            >
              {!!session.name && (
                <Text
                  style={{
                    color: color.text,
                    fontSize: 17,
                    fontFamily: fonts.semibold,
                  }}
                >
                  {t("signedInAs", { name: session.name })}
                </Text>
              )}
              <Theme.Provider value={dark ? "dark" : "light"}>
                <Button
                  testID="sign-out"
                  variant="secondary"
                  label={t("signOut")}
                  onPress={signOut}
                />
              </Theme.Provider>
            </View>
          </View>
        )}
        {(["language", "theme"] as const).map((group) => (
          <View key={group} style={{ gap: 10 }}>
            <Text
              accessibilityRole="header"
              style={{
                fontSize: 15,
                fontFamily: fonts.semibold,
                color: color.secondary,
                letterSpacing: 0.4,
              }}
            >
              {t(group === "theme" ? "appearance" : group)}
            </Text>
            <View
              style={{
                backgroundColor: color.surface,
                borderRadius: tokens.radius.card,
                overflow: "hidden",
              }}
            >
              {(group === "theme" ? themes : languages).map((value, index) => {
                const selected = preferences[group] === value;
                return (
                  <Pressable
                    key={value}
                    testID={group + "-" + value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={t(value)}
                    onPress={() => save({ ...preferences, [group]: value })}
                    android_ripple={{ color: color.selected }}
                    style={({ pressed }) => ({
                      minHeight: 56,
                      paddingHorizontal: 16,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      borderTopWidth: index === 0 ? 0 : 1,
                      borderTopColor: color.hairline,
                      backgroundColor: pressed ? color.selected : "transparent",
                    })}
                  >
                    <Text
                      style={{
                        color: color.text,
                        fontSize: 17,
                        flex: 1,
                        fontFamily: selected ? fonts.semibold : fonts.regular,
                      }}
                    >
                      {t(value)}
                    </Text>
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        borderWidth: selected ? 7 : 2,
                        borderColor: selected ? color.accent : color.border,
                      }}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
        {error && (
          <View style={{ gap: 4 }}>
            <Text accessibilityRole="alert" style={{ color: color.text }}>
              {t(error)}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={retry}
              style={{ minHeight: 48, justifyContent: "center" }}
            >
              <Text style={{ color: color.accent, fontFamily: fonts.semibold }}>
                {t("retry")}
              </Text>
            </Pressable>
          </View>
        )}
        {__DEV__ && (
          <Theme.Provider value={dark ? "dark" : "light"}>
            <Button
              variant="secondary"
              label={t("gallery")}
              onPress={openGallery}
            />
          </Theme.Provider>
        )}
      </PageScroll>
    </SafeAreaView>
  );
}
