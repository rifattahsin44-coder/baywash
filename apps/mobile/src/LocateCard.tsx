import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn } from "react-native-reanimated";
import type { LatLng } from "@baywash/shared";
import { brandColors, fonts, tokens, type Palette } from "@baywash/ui";
import { findMe, openLocationSettings } from "./locate";

type State =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "found"; areaId: string; accuracy: number | null }
  | { kind: "outside" }
  | { kind: "denied"; canAskAgain: boolean }
  | { kind: "off" }
  | { kind: "failed" };

/**
 * One tap to say "my car is here": finds the phone's location, checks we
 * wash there, and fills in the parking details.
 */
export function LocateCard({
  c,
  ar,
  communityName,
  onFound,
  onAdjust,
}: {
  c: Palette;
  ar: boolean;
  communityName: (id: string) => string;
  onFound: (point: LatLng, areaId: string | null, building: string) => void;
  onAdjust: () => void;
}) {
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function locate() {
    if (state.kind === "busy") return;
    setState({ kind: "busy" });
    const r = await findMe();
    if (r.status === "found") {
      onFound(r.point, r.areaId, r.building);
      if (r.areaId) {
        setState({ kind: "found", areaId: r.areaId, accuracy: r.accuracy });
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => undefined);
      } else {
        setState({ kind: "outside" });
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Warning,
        ).catch(() => undefined);
      }
    } else if (r.status === "denied")
      setState({ kind: "denied", canAskAgain: r.canAskAgain });
    else setState({ kind: r.status });
  }

  const found = state.kind === "found";
  const busy = state.kind === "busy";
  const title = found
    ? t("Your car is here", "سيارتك هنا")
    : busy
      ? t("Finding your location…", "جارٍ تحديد موقعك…")
      : t("Use my current location", "استخدم موقعي الحالي");
  const detail = (() => {
    switch (state.kind) {
      case "found":
        return (
          t("Dubai · ", "دبي · ") +
          communityName(state.areaId) +
          (state.accuracy && state.accuracy <= 100
            ? t(" · accurate to ", " · بدقة ") +
              Math.round(state.accuracy) +
              t(" m", " م")
            : "")
        );
      case "busy":
        return t("This takes a few seconds", "يستغرق ذلك بضع ثوانٍ");
      case "outside":
        return t(
          "You're outside our service area. Pick your community below or pin the spot on the map.",
          "أنت خارج منطقة خدمتنا. اختر منطقتك أدناه أو حدّد الموقع على الخريطة.",
        );
      case "denied":
        return state.canAskAgain
          ? t(
              "Location wasn't allowed. Tap to try again.",
              "لم يتم السماح بالموقع. اضغط للمحاولة مجدداً.",
            )
          : t(
              "Location is off for BayWash. Turn it on in Settings.",
              "الموقع غير مفعّل لـ BayWash. فعّله من الإعدادات.",
            );
      case "off":
        return t(
          "Your phone's location is switched off. Turn it on and try again.",
          "خدمة الموقع في هاتفك متوقفة. فعّلها وحاول مجدداً.",
        );
      case "failed":
        return t(
          "We couldn't get a signal. Try again or pin the spot on the map.",
          "تعذّر تحديد الموقع. حاول مجدداً أو حدّد الموقع على الخريطة.",
        );
      default:
        return t(
          "Fastest way: we pin your parking spot for you",
          "الطريقة الأسرع: نحدد موقف سيارتك تلقائياً",
        );
    }
  })();
  const needsSettings = state.kind === "denied" && !state.canAskAgain;

  return (
    <View style={{ gap: 8 }}>
      <Pressable
        testID="use-location"
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityHint={detail}
        accessibilityState={{ busy }}
        onPress={() => (needsSettings ? openLocationSettings() : void locate())}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          minHeight: 80,
          padding: 16,
          borderRadius: tokens.radius.card,
          backgroundColor: found
            ? c.selected
            : pressed
              ? brandColors.tidal
              : c.accent,
          borderWidth: found ? 2 : 0,
          borderColor: c.accent,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        })}
      >
        <View
          style={{
            width: 46,
            height: 46,
            borderRadius: 23,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: found ? c.accent : "rgba(255,255,255,0.18)",
          }}
        >
          {busy ? (
            <ActivityIndicator color={c.onAccent} />
          ) : found ? (
            <Text
              accessible={false}
              style={{
                color: c.onAccent,
                fontSize: 20,
                fontFamily: fonts.bold,
              }}
            >
              ✓
            </Text>
          ) : (
            // Crosshair, drawn so it matches the brand on every phone.
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                borderWidth: 2.5,
                borderColor: c.onAccent,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: c.onAccent,
                }}
              />
            </View>
          )}
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text
            style={{
              color: found ? c.text : c.onAccent,
              fontSize: 17,
              fontFamily: fonts.bold,
            }}
          >
            {title}
          </Text>
          <Animated.Text
            key={state.kind}
            entering={FadeIn.duration(180)}
            accessibilityLiveRegion="polite"
            style={{
              color: found ? c.secondary : c.onAccent,
              opacity: found ? 1 : 0.9,
              fontSize: 14,
              lineHeight: 19,
              fontFamily: fonts.regular,
            }}
          >
            {detail}
          </Animated.Text>
        </View>
      </Pressable>
      {found || state.kind === "outside" ? (
        <Pressable
          testID="adjust-on-map"
          accessibilityRole="button"
          onPress={onAdjust}
          hitSlop={6}
          style={{ alignSelf: "flex-start", paddingVertical: 4 }}
        >
          <Text
            style={{
              color: c.accent,
              fontSize: 15,
              fontFamily: fonts.semibold,
            }}
          >
            {found
              ? t(
                  "Not exactly right? Adjust on the map",
                  "ليس دقيقاً؟ عدّل على الخريطة",
                )
              : t("Pin the spot on the map", "حدّد الموقع على الخريطة")}
          </Text>
        </Pressable>
      ) : null}
      {needsSettings ? (
        <Text
          style={{
            color: c.secondary,
            fontSize: 13,
            fontFamily: fonts.regular,
          }}
        >
          {t(
            "Tap the button to open Settings, then allow Location.",
            "اضغط الزر لفتح الإعدادات ثم اسمح بالموقع.",
          )}
        </Text>
      ) : null}
    </View>
  );
}
