import { useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import MapView, {
  Circle,
  PROVIDER_GOOGLE,
  type Region,
} from "react-native-maps";
import * as Location from "expo-location";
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
import { Button, brandColors, fonts, tokens, type Palette } from "@baywash/ui";
import { mapStyle } from "./mapStyle";

/** True when this build can draw Google Maps (Android needs an API key). */
export const mapsAvailable =
  Platform.OS === "ios" || !!process.env.EXPO_PUBLIC_ANDROID_MAPS_KEY;

const dubai: Region = {
  ...dubaiCenter,
  latitudeDelta: 0.32,
  longitudeDelta: 0.32,
};
const close = (point: LatLng): Region => ({
  ...point,
  latitudeDelta: 0.012,
  longitudeDelta: 0.012,
});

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
  const [mapView, setMapView] = useState<MapView | null>(null);
  const [center, setCenter] = useState<LatLng>(initial ?? dubaiCenter);
  const [locating, setLocating] = useState(false);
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

  async function locate() {
    setNote("");
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setNote(
          t(
            "Location is off for BayWash. Move the map to your building instead.",
            "الموقع غير مفعّل لـ BayWash. حرّك الخريطة إلى مبناك بدلاً من ذلك.",
          ),
        );
        return;
      }
      const here = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      mapView?.animateToRegion(close(here.coords), 600);
    } catch {
      setNote(
        t(
          "We couldn't find your location. Move the map to your building instead.",
          "تعذّر تحديد موقعك. حرّك الخريطة إلى مبناك بدلاً من ذلك.",
        ),
      );
    } finally {
      setLocating(false);
    }
  }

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
        <MapView
          ref={setMapView}
          testID="parking-map"
          provider={PROVIDER_GOOGLE}
          style={{ flex: 1 }}
          initialRegion={initial ? close(initial) : dubai}
          customMapStyle={mapStyle}
          onRegionChange={() => {
            lift.value = withTiming(14, { duration: 120 });
          }}
          onRegionChangeComplete={(region) => {
            lift.value = withSpring(0, { damping: 12, stiffness: 180 });
            setCenter({
              latitude: region.latitude,
              longitude: region.longitude,
            });
          }}
          showsUserLocation={false}
          showsMyLocationButton={false}
          showsCompass={false}
          showsBuildings
          showsIndoors={false}
          showsTraffic={false}
          toolbarEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          moveOnMarkerPress={false}
          minZoomLevel={9}
          maxZoomLevel={19}
          loadingEnabled
          loadingBackgroundColor={c.surface}
          loadingIndicatorColor={c.accent}
        >
          {coverageAreas.map((a) => (
            <Circle
              key={a.id}
              center={a}
              radius={a.radiusKm * 1000}
              strokeWidth={1.5}
              strokeColor={brandColors.tidal + "AA"}
              fillColor={brandColors.tidal + "1F"}
            />
          ))}
        </MapView>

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
            style={[{ alignItems: "center", marginBottom: 46 }, pinStyle]}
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
                () => mapView?.animateToRegion(close(a), 650),
                "jump-" + a.id,
                area?.id === a.id,
              ),
            )}
          </ScrollView>
        </View>

        <Pressable
          testID="locate-me"
          accessibilityRole="button"
          accessibilityLabel={t("Use my location", "استخدم موقعي")}
          onPress={() => void locate()}
          style={({ pressed }) => ({
            position: "absolute",
            end: 16,
            bottom: 20,
            width: 52,
            height: 52,
            borderRadius: 26,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: pressed ? c.selected : c.background,
            shadowColor: "#000",
            shadowOpacity: 0.18,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 3 },
            elevation: 6,
          })}
        >
          <View
            style={{
              width: 20,
              height: 20,
              borderRadius: 10,
              borderWidth: 2,
              borderColor: locating ? c.secondary : c.accent,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: locating ? c.secondary : c.accent,
              }}
            />
          </View>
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
