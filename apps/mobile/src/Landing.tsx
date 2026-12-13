import { useEffect, useState } from "react";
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
import { useLandingContent } from "./useLandingContent";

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
  session,
  getStarted,
  logIn,
  explore,
  bookWash,
  myBookings,
  openSettings,
}: {
  prefs: PreferencesApi;
  session: { ready: boolean; user: string | null; name: string };
  getStarted: () => void;
  logIn: () => void;
  explore: () => void;
  bookWash: () => void;
  myBookings: () => void;
  openSettings: () => void;
}) {
  const { t, rtl } = prefs;
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  // Short screens (iPhone SE, small Androids): a slightly shorter photo and
  // no perk list, so every button stays on screen without scrolling.
  const compact = height < 720;
  const heroHeight = Math.round(height * (compact ? 0.52 : 0.55));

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

  // Text and photo managers set in the console; built-in copy otherwise.
  const content = useLandingContent(rtl);
  const [photoFailed, setPhotoFailed] = useState(false);
  const perks = content.perks ?? [
    t("perkBay"),
    t("perkCash"),
    t("perkLanguages"),
  ];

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
          source={
            content.heroUrl && !photoFailed ? { uri: content.heroUrl } : hero
          }
          onError={() => setPhotoFailed(true)}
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
              accessibilityLabel={t("account")}
              onPress={openSettings}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                backgroundColor: pressed ? "#FFFFFF40" : "#FFFFFF26",
                borderWidth: 1,
                borderColor: "#FFFFFF55",
              })}
            >
              <View
                accessible={false}
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  borderWidth: 2,
                  borderColor: brandColors.white,
                }}
              />
              <View
                accessible={false}
                style={{
                  width: 18,
                  height: 8,
                  borderTopLeftRadius: 9,
                  borderTopRightRadius: 9,
                  borderWidth: 2,
                  borderBottomWidth: 0,
                  borderColor: brandColors.white,
                }}
              />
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
            // Big text settings still grow it, but never past the photo.
            maxFontSizeMultiplier={1.25}
            style={{
              color: brandColors.white,
              fontFamily: fonts.bold,
              fontSize: compact ? 34 : tokens.type.display,
              lineHeight: (compact ? 34 : tokens.type.display) * 1.08,
              letterSpacing: rtl ? 0 : -1,
              textAlign: "auto",
            }}
          >
            {content.headline ?? t("heroTitle")}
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
            {session.user && session.name
              ? t("welcomeBack", { name: session.name.split(" ")[0] })
              : (content.body ?? t("heroBody"))}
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
          paddingTop: compact ? 22 : 28,
          paddingBottom: insets.bottom + (compact ? 12 : 20),
          gap: compact ? 12 : 16,
        }}
      >
        <View style={{ gap: 10, display: compact ? "none" : "flex" }}>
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
        <View style={{ flex: 1, minHeight: 8 }} />
        <Theme.Provider value="light">
          <View style={{ gap: 12 }}>
            {session.user ? (
              <>
                <Button
                  testID="book-wash"
                  label={t("bookWash")}
                  onPress={bookWash}
                />
                <Button
                  testID="my-bookings"
                  variant="secondary"
                  label={t("myBookings")}
                  onPress={myBookings}
                />
              </>
            ) : (
              <>
                <Button
                  testID="get-started"
                  label={t("getStarted")}
                  onPress={getStarted}
                />
                <Button
                  testID="landing-log-in"
                  variant="secondary"
                  label={t("logIn")}
                  onPress={logIn}
                />
              </>
            )}
          </View>
        </Theme.Provider>
        <Pressable
          testID="browse-washes"
          accessibilityRole="button"
          onPress={explore}
          hitSlop={6}
          style={{
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              color: brandColors.petrol,
              fontFamily: fonts.semibold,
              fontSize: 15,
            }}
          >
            {t("explore")}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
