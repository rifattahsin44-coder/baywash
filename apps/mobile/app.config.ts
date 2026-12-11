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
      foregroundImage: "./assets/mark.png",
      backgroundColor: "#0e1a2b",
    },
  },
  plugins: [
    "expo-router",
    [
      "expo-splash-screen",
      {
        image: "./assets/mark.png",
        imageWidth: 160,
        backgroundColor: "#0e1a2b",
      },
    ],
    ["expo-localization", { supportedLocales: ["en", "ar"] }],
    "expo-sqlite",
    "./plugins/withShortCmakeObjectPaths.js",
    [
      "react-native-maps",
      { androidGoogleMapsApiKey: process.env.EXPO_PUBLIC_ANDROID_MAPS_KEY },
    ],
    ...(process.env.EXPO_PUBLIC_SENTRY_DSN
      ? ["@sentry/react-native/expo"]
      : []),
  ],
};
export default config;
