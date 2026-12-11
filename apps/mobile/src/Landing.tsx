import { useEffect } from "react";
import {
  Image,
  Pressable,
  StatusBar,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Button, Theme, brandColors, fonts, tokens } from "@baywash/ui";
import type { PreferencesApi } from "./usePreferences";

const hero = require("../assets/images/hero.jpg");
const logoWhite = require("../assets/brand/logo-white.png");

function Check() {
  return (
    <View
      accessible={false}
      style={{
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: brandColors.petrol,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View
        style={{
          width: 9,
          height: 5,
          marginTop: -2,
          borderLeftWidth: 2,
          borderBottomWidth: 2,
          borderColor: brandColors.white,
          transform: [{ rotate: "-45deg" }],
        }}
      />
    </View>
  );
}

export function Landing({
  prefs,
  browse,
  signIn,
  openSettings,
}: {
  prefs: PreferencesApi;
  browse: () => void;
  signIn: () => void;
  openSettings: () => void;
}) {
  const { t, rtl } = prefs;
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const heroHeight = Math.round(height * 0.6);

  // A slow settle of the photo gives the screen depth without blocking input.
  const zoom = useSharedValue(reduceMotion ? 1 : 1.08);
  useEffect(() => {
    if (!reduceMotion)
      zoom.value = withTiming(1, {
        duration: 1400,
        easing: Easing.out(Easing.cubic),
      });
  }, [reduceMotion, zoom]);
  const heroStyle = useAnimatedStyle(() => ({
    transform: [{ scale: zoom.value }],
  }));

  const rise = (delay: number) =>
    FadeInDown.delay(delay)
      .duration(tokens.motion.slow)
      .easing(Easing.out(Easing.cubic))
      .reduceMotion(ReduceMotion.System);

  const perks = [t("perkBay"), t("perkCash"), t("perkLanguages")];

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: brandColors.white,
        direction: rtl ? "rtl" : "ltr",
      }}
    >
      <StatusBar barStyle="light-content" />
      <View style={{ height: heroHeight, overflow: "hidden" }}>
        <Animated.Image
          source={hero}
          accessible={false}
          resizeMode="cover"
          style={[{ width: "100%", height: "100%" }, heroStyle]}
        />
        <View
          style={{
            position: "absolute",
            top: insets.top + 12,
            start: 24,
            end: 16,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Animated.View
            entering={FadeIn.duration(tokens.motion.slow).reduceMotion(
              ReduceMotion.System,
            )}
          >
            <Image
              source={logoWhite}
              accessibilityRole="image"
              accessibilityLabel="BayWash"
              style={{ height: 34, width: 34 * (527 / 120) }}
              resizeMode="contain"
            />
          </Animated.View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable
              testID="toggle-language"
              accessibilityRole="button"
              accessibilityLabel={rtl ? "English" : "العربية"}
              onPress={() =>
                prefs.save({
                  ...prefs.preferences,
                  language: rtl ? "en" : "ar",
                })
              }
              style={({ pressed }) => ({
                height: 44,
                paddingHorizontal: 14,
                borderRadius: 22,
                justifyContent: "center",
                backgroundColor: pressed ? "#FFFFFF40" : "#FFFFFF26",
                borderWidth: 1,
                borderColor: "#FFFFFF55",
              })}
            >
              <Text
                style={{
                  color: brandColors.white,
                  fontFamily: fonts.semibold,
                  fontSize: 15,
                }}
              >
                {rtl ? "English" : "عربي"}
              </Text>
            </Pressable>
            <Pressable
              testID="open-settings"
              accessibilityRole="button"
              accessibilityLabel={t("settings")}
              onPress={openSettings}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
                backgroundColor: pressed ? "#FFFFFF40" : "#FFFFFF26",
                borderWidth: 1,
                borderColor: "#FFFFFF55",
              })}
            >
              {[6, 12, 4].map((offset, i) => (
                <View
                  key={i}
                  accessible={false}
                  style={{
                    width: 18,
                    height: 2,
                    borderRadius: 1,
                    backgroundColor: brandColors.white,
                  }}
                >
                  <View
                    style={{
                      position: "absolute",
                      start: offset - 3,
                      top: -2,
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: brandColors.white,
                    }}
                  />
                </View>
              ))}
            </Pressable>
          </View>
        </View>
        <View
          style={{
            position: "absolute",
            start: 24,
            end: 24,
            bottom: 56,
            gap: 12,
          }}
        >
          <Animated.Text
            entering={rise(120)}
            accessibilityRole="header"
            style={{
              color: brandColors.white,
              fontFamily: fonts.bold,
              fontSize: tokens.type.display,
              lineHeight: tokens.type.display * 1.08,
              letterSpacing: rtl ? 0 : -1,
              textAlign: "auto",
            }}
          >
            {t("heroTitle")}
          </Animated.Text>
          <Animated.Text
            entering={rise(220)}
            style={{
              color: "#FFFFFFE0",
              fontFamily: fonts.regular,
              fontSize: 17,
              lineHeight: 24,
            }}
          >
            {t("heroBody")}
          </Animated.Text>
        </View>
      </View>

      <Animated.View
        entering={rise(300)}
        style={{
          flex: 1,
          marginTop: -28,
          backgroundColor: brandColors.white,
          borderTopStartRadius: tokens.radius.sheet,
          borderTopEndRadius: tokens.radius.sheet,
          paddingHorizontal: 24,
          paddingTop: 28,
          paddingBottom: insets.bottom + 20,
          gap: 20,
        }}
      >
        <View style={{ gap: 12 }}>
          {perks.map((perk) => (
            <View
              key={perk}
              accessible
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <Check />
              <Text
                style={{
                  color: brandColors.ink,
                  fontFamily: fonts.medium,
                  fontSize: 16,
                }}
              >
                {perk}
              </Text>
            </View>
          ))}
        </View>
        <View style={{ flex: 1 }} />
        <Theme.Provider value="light">
          <Button testID="browse-washes" label={t("browse")} onPress={browse} />
        </Theme.Provider>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 6,
          }}
        >
          <Text
            style={{
              color: "#4A6266",
              fontFamily: fonts.regular,
              fontSize: 15,
            }}
          >
            {t("haveAccount")}
          </Text>
          <Pressable
            testID="landing-sign-in"
            accessibilityRole="button"
            onPress={signIn}
            hitSlop={10}
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <Text
              style={{
                color: brandColors.petrol,
                fontFamily: fonts.semibold,
                fontSize: 15,
                textDecorationLine: "underline",
              }}
            >
              {t("signIn")}
            </Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}
