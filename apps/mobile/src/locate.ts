import { Linking, Platform } from "react-native";
import * as Location from "expo-location";
import { coveringArea, type LatLng } from "@baywash/shared";

export type Located =
  | {
      status: "found";
      point: LatLng;
      accuracy: number | null;
      areaId: string | null;
      building: string;
    }
  | { status: "denied"; canAskAgain: boolean }
  | { status: "off" }
  | { status: "failed" };

/** True if the customer already allowed location, without asking again. */
export async function locationAllowed() {
  try {
    return (await Location.getForegroundPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Opens this app's settings page so the customer can turn location on. */
export const openLocationSettings = () => {
  // Browsers have no app settings page; the message explains what to do.
  if (Platform.OS !== "web") void Linking.openSettings().catch(() => undefined);
};

/**
 * Finds the customer: asks permission (only when needed), uses a recent fix
 * for speed, then a fresh one for accuracy, and names the building if the
 * phone can. Never throws.
 */
export async function findMe(): Promise<Located> {
  try {
    let permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted && permission.canAskAgain)
      permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted)
      return { status: "denied", canAskAgain: permission.canAskAgain };
    if (!(await Location.hasServicesEnabledAsync())) return { status: "off" };

    const recent = await Location.getLastKnownPositionAsync({
      maxAge: 60000,
      requiredAccuracy: 50,
    }).catch(() => null);
    const fix =
      recent ??
      (await Promise.race([
        Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        }),
        new Promise<null>((done) => setTimeout(() => done(null), 12000)),
      ]));
    if (!fix) return { status: "failed" };
    const point = {
      latitude: fix.coords.latitude,
      longitude: fix.coords.longitude,
    };

    // Building or street name, if the phone's geocoder knows it.
    let building = "";
    try {
      const [place] = await Promise.race([
        Location.reverseGeocodeAsync(point),
        new Promise<[]>((done) => setTimeout(() => done([]), 4000)),
      ]);
      const name = place?.name?.trim() ?? "";
      // Plain house numbers aren't helpful as a building name.
      building = name && !/^\d+$/.test(name) ? name : (place?.street ?? "");
    } catch {
      building = "";
    }

    return {
      status: "found",
      point,
      accuracy: fix.coords.accuracy ?? null,
      areaId: coveringArea(point)?.id ?? null,
      building,
    };
  } catch {
    return { status: "failed" };
  }
}
