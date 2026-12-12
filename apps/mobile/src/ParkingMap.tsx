import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { findMe, locationAllowed } from "./locate";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import {
  coverageAreas,
  coveringArea,
  dubaiCenter,
  type LatLng,
} from "@baywash/shared";
import { MapCanvas } from "./MapCanvas";
import {
  closeZoom,
  overviewZoom,
  prefetchMapStyle,
  styleCache,
  type MapApi,
  type MapStyle,
} from "./mapShared";
import { Button, brandColors, fonts, tokens, type Palette } from "@baywash/ui";

export { prefetchMapStyle } from "./mapShared";

/**
 * Full-screen pin picker. The pin stays in the middle and the customer moves
 * the map under it, which keeps gestures simple and never fights a scroll view.
 */
export function ParkingMap({
  c,
  ar,
  communityName,
  initial,
  back,
  done,
}: {
  c: Palette;
  ar: boolean;
  communityName: (id: string) => string;
  initial?: LatLng | null;
  back: () => void;
  done: (point: LatLng, communityId: string) => void;
}) {
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  // Held in state, not a ref, so render code never reads a ref.
  const [api, setApi] = useState<MapApi | null>(null);
  const [style, setStyle] = useState<MapStyle | null>(styleCache);
  const [failed, setFailed] = useState(false);
  const fly = (p: LatLng, duration = 650) => api?.flyTo(p, duration);
  const [center, setCenter] = useState<LatLng>(initial ?? dubaiCenter);
  const [locating, setLocating] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [user, setUser] = useState<LatLng | null>(null);
  const [note, setNote] = useState("");
  const area = coveringArea(center);

  // The pin lifts while the map moves and settles when it stops.
  const lift = useSharedValue(0);
  const pinStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -lift.value }],
  }));
  const shadowStyle = useAnimatedStyle(() => ({
    opacity: 0.35 - lift.value / 40,
    transform: [{ scale: 1 - lift.value / 30 }],
  }));

  useEffect(() => {
    if (styleCache) return;
    let active = true;
    void prefetchMapStyle().then((loaded) => active && setStyle(loaded));
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (Platform.OS === "web") return; // only Android has a Back key
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => sub.remove();
  }, [back]);
  const initialView = useMemo(
    () =>
      initial
        ? { center: initial, zoom: closeZoom }
        : { center: dubaiCenter, zoom: overviewZoom },
    // Only the first value matters; the camera owns the view afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  async function locate() {
    if (locating) return;
    setNote("");
    setLocating(true);
    const r = await findMe();
    setLocating(false);
    if (r.status === "found") {
      setAllowed(true);
      setUser(r.point);
      fly(r.point, 800);
      return;
    }
    setNote(
      r.status === "denied"
        ? r.canAskAgain
          ? t(
              "Location wasn't allowed. Move the map to your building instead.",
              "لم يتم السماح بالموقع. حرّك الخريطة إلى مبناك بدلاً من ذلك.",
            )
          : t(
              "Location is off for BayWash. Turn it on in Settings, or move the map to your building.",
              "الموقع غير مفعّل لـ BayWash. فعّله من الإعدادات أو حرّك الخريطة إلى مبناك.",
            )
        : r.status === "off"
          ? t(
              "Your phone's location is switched off. Turn it on and try again.",
              "خدمة الموقع في هاتفك متوقفة. فعّلها وحاول مجدداً.",
            )
          : t(
              "We couldn't find your location. Move the map to your building instead.",
              "تعذّر تحديد موقعك. حرّك الخريطة إلى مبناك بدلاً من ذلك.",
            ),
    );
  }

  // If location is already allowed and nothing is pinned yet, start on the
  // customer instead of all of Dubai. Never asks for permission by itself.
  useEffect(() => {
    let active = true;
    void locationAllowed().then((ok) => {
      if (!active || !ok) return;
      setAllowed(true);
      if (!initial && api) void locate();
    });
    return () => {
      active = false;
    };
    // Runs once the map is ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  const chip = (label: string, onPress: () => void, id: string, on = false) => (
    <Pressable
      key={id}
      testID={id}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 40,
        paddingHorizontal: 14,
        borderRadius: 999,
        justifyContent: "center",
        backgroundColor: on ? c.accent : pressed ? c.selected : c.background,
        shadowColor: "#000",
        shadowOpacity: 0.12,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 3,
      })}
    >
      <Text
        style={{
          color: on ? c.onAccent : c.text,
          fontSize: 14,
          fontFamily: fonts.semibold,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={{ flex: 1 }}>
        {style ? (
          <MapCanvas
            mapStyle={style}
            initial={initialView}
            areaId={area?.id ?? null}
            user={allowed ? user : null}
            ar={ar}
            onReady={setApi}
            onLoad={() => setFailed(false)}
            onFail={() => setFailed(true)}
            onMoveStart={() => {
              lift.value = withTiming(14, { duration: 120 });
            }}
            onMoveEnd={(next) => {
              lift.value = withSpring(0, { damping: 12, stiffness: 180 });
              // A soft tick when the pin moves into or out of a service area.
              if (coveringArea(next)?.id !== area?.id)
                void Haptics.selectionAsync().catch(() => undefined);
              setCenter(next);
            }}
          />
        ) : (
          <View
            style={{
              flex: 1,
              backgroundColor: c.surface,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ActivityIndicator color={c.accent} />
          </View>
        )}
        {failed ? (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              bottom: 84,
              start: 16,
              end: 84,
              padding: 12,
              borderRadius: 14,
              backgroundColor: c.background,
            }}
          >
            <Text
              accessibilityRole="alert"
              style={{ color: c.text, fontSize: 14, fontFamily: fonts.regular }}
            >
              {t(
                "The map needs internet. You can still type your building and bay.",
                "الخريطة تحتاج إلى الإنترنت. يمكنك كتابة المبنى والموقف.",
              )}
            </Text>
          </View>
        ) : null}

        {/* Fixed centre pin with a ground shadow. */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            start: 0,
            end: 0,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Animated.View
            style={[
              {
                position: "absolute",
                width: 14,
                height: 6,
                borderRadius: 7,
                backgroundColor: "#000",
                marginTop: 2,
              },
              shadowStyle,
            ]}
          />
          <Animated.View
            style={[{ alignItems: "center", marginBottom: 54 }, pinStyle]}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: c.accent,
                borderWidth: 3,
                borderColor: brandColors.white,
                alignItems: "center",
                justifyContent: "center",
                shadowColor: "#000",
                shadowOpacity: 0.25,
                shadowRadius: 6,
                shadowOffset: { width: 0, height: 3 },
                elevation: 6,
              }}
            >
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: brandColors.white,
                }}
              />
            </View>
            <View style={{ width: 3, height: 14, backgroundColor: c.accent }} />
          </Animated.View>
        </View>

        {/* Back button and community shortcuts over the map. */}
        <View
          style={{
            position: "absolute",
            top: 8,
            start: 0,
            end: 0,
            gap: 10,
          }}
        >
          <View style={{ paddingHorizontal: 16, flexDirection: "row" }}>
            <Pressable
              testID="map-back"
              accessibilityRole="button"
              accessibilityLabel={t("Back", "رجوع")}
              onPress={back}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: pressed ? c.selected : c.background,
                shadowColor: "#000",
                shadowOpacity: 0.15,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 2 },
                elevation: 4,
              })}
            >
              <Text
                accessible={false}
                style={{
                  color: c.text,
                  fontSize: 20,
                  fontFamily: fonts.semibold,
                }}
              >
                {ar ? "→" : "←"}
              </Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
          >
            {coverageAreas.map((a) =>
              chip(
                communityName(a.id) || a.id,
                () => fly(a),
                "jump-" + a.id,
                area?.id === a.id,
              ),
            )}
          </ScrollView>
        </View>

        <Pressable
          testID="locate-me"
          accessibilityRole="button"
          accessibilityLabel={t("My location", "موقعي")}
          accessibilityState={{ busy: locating }}
          onPress={() => void locate()}
          style={({ pressed }) => ({
            position: "absolute",
            end: 16,
            bottom: 34,
            height: 48,
            paddingHorizontal: 16,
            borderRadius: 24,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            backgroundColor: pressed ? c.selected : c.background,
            shadowColor: "#000",
            shadowOpacity: 0.18,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 3 },
            elevation: 6,
          })}
        >
          {locating ? (
            <ActivityIndicator size="small" color={c.accent} />
          ) : (
            <View
              style={{
                width: 18,
                height: 18,
                borderRadius: 9,
                borderWidth: 2,
                borderColor: c.accent,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 3.5,
                  backgroundColor: c.accent,
                }}
              />
            </View>
          )}
          <Text
            style={{ color: c.text, fontSize: 15, fontFamily: fonts.semibold }}
          >
            {locating
              ? t("Finding you…", "جارٍ تحديد موقعك…")
              : t("My location", "موقعي")}
          </Text>
        </Pressable>
      </View>

      {/* Bottom card: where the pin is and whether we wash there. */}
      <View
        style={{
          marginTop: -20,
          borderTopStartRadius: tokens.radius.sheet,
          borderTopEndRadius: tokens.radius.sheet,
          backgroundColor: c.background,
          paddingHorizontal: 24,
          paddingTop: 22,
          paddingBottom: 20,
          gap: 12,
          shadowColor: "#000",
          shadowOpacity: 0.08,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: -2 },
          elevation: 8,
        }}
      >
        <Text
          accessibilityRole="header"
          style={{ color: c.text, fontSize: 22, fontFamily: fonts.bold }}
        >
          {t("Pin your parking spot", "حدّد موقف سيارتك")}
        </Text>
        <View
          accessibilityLiveRegion="polite"
          style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
        >
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: area ? brandColors.tidal : "#C2410C",
            }}
          />
          <Text
            style={{
              flex: 1,
              color: c.secondary,
              fontSize: 15,
              lineHeight: 21,
              fontFamily: fonts.regular,
            }}
          >
            {area
              ? t(
                  "We wash in " + communityName(area.id) + ".",
                  "نخدم " + communityName(area.id) + ".",
                )
              : t(
                  "Outside our service area. Move the pin into a shaded area.",
                  "خارج منطقة الخدمة. حرّك الدبوس إلى منطقة مظللة.",
                )}
          </Text>
        </View>
        {note ? (
          <Text
            accessibilityRole="alert"
            style={{ color: c.text, fontSize: 14, fontFamily: fonts.regular }}
          >
            {note}
          </Text>
        ) : null}
        <Button
          testID="confirm-pin"
          label={t("Confirm this spot", "تأكيد هذا الموقع")}
          disabled={!area}
          onPress={() => area && done(center, area.id)}
        />
      </View>
    </View>
  );
}
