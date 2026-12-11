import type { ExpoConfig } from "expo/config";
import { brand } from "./brand.config.ts";
const config: ExpoConfig = {
  name: brand.name,
  owner: "rifathyuga44",
  extra: { eas: { projectId: "e5f25b7c-3983-4eef-b190-f5f74d781515" } },
  slug: brand.slug,
  scheme: brand.slug,
  version: "0.1.0",
  platforms: ["android", "ios"],
  userInterfaceStyle: "automatic",
  ios: { bundleIdentifier: brand.identifier },
  icon: "./assets/icon.png",
  android: {
    package: brand.identifier,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      monochromeImage: "./assets/adaptive-monochrome.png",
      backgroundColor: "#005F60",
    },
  },
  plugins: [
    "expo-router",
    [
      "expo-splash-screen",
      {
        image: "./assets/splash-icon.png",
        imageWidth: 120,
        backgroundColor: "#FFFFFF",
      },
    ],
    ["expo-localization", { supportedLocales: ["en", "ar"] }],
    "expo-sqlite",
    "./plugins/withShortCmakeObjectPaths.js",
    [
      "react-native-maps",
      { androidGoogleMapsApiKey: process.env.EXPO_PUBLIC_ANDROID_MAPS_KEY },
    ],
    [
      "expo-location",
      {
        locationWhenInUsePermission:
          "BayWash uses your location to pin where your car is parked.",
        isAndroidBackgroundLocationEnabled: false,
        isIosBackgroundLocationEnabled: false,
      },
    ],
    // Google sign-in needs no Android plugin; iOS needs the reversed client ID.
    ...(process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME
      ? [
          [
            "@react-native-google-signin/google-signin",
            { iosUrlScheme: process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME },
          ] as [string, Record<string, string>],
        ]
      : []),
    ...(process.env.EXPO_PUBLIC_SENTRY_DSN
      ? ["@sentry/react-native/expo"]
      : []),
  ],
};
export default config;
