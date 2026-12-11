import { useState } from "react";
import { usePreferences } from "@/usePreferences";
import { Landing } from "../src/Landing";
import { Settings } from "../src/Settings";
import { Gallery } from "../src/Gallery";
import { Booking } from "../src/Booking";

type Screen = "landing" | "settings" | "booking" | "gallery";

export default function Home() {
  const prefs = usePreferences();
  const [screen, setScreen] = useState<Screen>("landing");
  const home = () => setScreen("landing");
  if (screen === "booking")
    return <Booking dark={prefs.dark} ar={prefs.rtl} close={home} />;
  if (__DEV__ && screen === "gallery")
    return (
      <Gallery
        dark={prefs.dark}
        language={prefs.preferences.language}
        close={() => setScreen("settings")}
      />
    );
  if (screen === "settings")
    return (
      <Settings
        prefs={prefs}
        close={home}
        openGallery={() => setScreen("gallery")}
      />
    );
  return (
    <Landing
      prefs={prefs}
      browse={() => setScreen("booking")}
      signIn={() => setScreen("booking")}
      openSettings={() => setScreen("settings")}
    />
  );
}
