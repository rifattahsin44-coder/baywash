import { Slot } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { monitor } from "@/monitoring";
import { useFonts } from "expo-font";
import { Figtree_400Regular } from "@expo-google-fonts/figtree/400Regular";
import { BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque/700Bold";
import * as Splash from "expo-splash-screen";
import { useEffect } from "react";
void Splash.preventAutoHideAsync();
function RootLayout() {
  const [loaded, error] = useFonts({
    Bricolage: BricolageGrotesque_700Bold,
    Figtree: Figtree_400Regular,
  });
  useEffect(() => {
    if (loaded || error) void Splash.hideAsync();
  }, [loaded, error]);
  if (!loaded && !error) return null;
  return (
    <SafeAreaProvider>
      <Slot />
    </SafeAreaProvider>
  );
}
export default monitor ? monitor(RootLayout) : RootLayout;
