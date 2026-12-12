import { Slot } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { monitor } from "@/monitoring";
import { useFonts } from "expo-font";
import { Outfit_400Regular } from "@expo-google-fonts/outfit/400Regular";
import { Outfit_500Medium } from "@expo-google-fonts/outfit/500Medium";
import { Outfit_600SemiBold } from "@expo-google-fonts/outfit/600SemiBold";
import { Outfit_700Bold } from "@expo-google-fonts/outfit/700Bold";
import { fonts } from "@baywash/ui";
import * as Splash from "expo-splash-screen";
import { useEffect } from "react";
void Splash.preventAutoHideAsync();
Splash.setOptions({ duration: 280, fade: true });
function RootLayout() {
  const [loaded, error] = useFonts({
    [fonts.regular]: Outfit_400Regular,
    [fonts.medium]: Outfit_500Medium,
    [fonts.semibold]: Outfit_600SemiBold,
    [fonts.bold]: Outfit_700Bold,
  });
  useEffect(() => {
    if (loaded || error) void Splash.hideAsync();
  }, [loaded, error]);
  if (!loaded && !error) return null;
  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <Slot />
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}
export default monitor ? monitor(RootLayout) : RootLayout;
