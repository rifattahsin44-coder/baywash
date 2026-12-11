import { useState } from "react";
import { usePreferences } from "@/usePreferences";
import { useSession } from "@/useSession";
import { getBackend } from "@/backend";
import { Landing } from "../src/Landing";
import { Settings } from "../src/Settings";
import { Gallery } from "../src/Gallery";
import { Booking, resumeBookingAt } from "../src/Booking";
import { Auth, type AuthMode } from "../src/Auth";

type Screen =
  | { name: "landing" }
  | { name: "settings" }
  | { name: "gallery" }
  | { name: "booking" }
  | { name: "auth"; mode: AuthMode; from: "landing" | "booking" };

export default function Home() {
  const prefs = usePreferences();
  const session = useSession();
  const [screen, setScreen] = useState<Screen>({ name: "landing" });
  const home = () => setScreen({ name: "landing" });
  const book = (step: "browse" | "garage" | "history") => {
    resumeBookingAt(step);
    setScreen({ name: "booking" });
  };

  if (screen.name === "auth")
    return (
      <Auth
        prefs={prefs}
        mode={screen.mode}
        setMode={(mode) => setScreen({ ...screen, mode })}
        back={() => (screen.from === "booking" ? book("browse") : home())}
        done={() => book("garage")}
      />
    );
  if (screen.name === "booking")
    return (
      <Booking
        dark={prefs.dark}
        ar={prefs.rtl}
        close={home}
        openAuth={() =>
          setScreen({ name: "auth", mode: "signup", from: "booking" })
        }
      />
    );
  if (__DEV__ && screen.name === "gallery")
    return (
      <Gallery
        dark={prefs.dark}
        language={prefs.preferences.language}
        close={() => setScreen({ name: "settings" })}
      />
    );
  if (screen.name === "settings")
    return (
      <Settings
        prefs={prefs}
        session={session}
        signOut={() => {
          void getBackend()?.client.auth.signOut();
          home();
        }}
        close={home}
        openGallery={() => setScreen({ name: "gallery" })}
      />
    );
  return (
    <Landing
      prefs={prefs}
      session={session}
      getStarted={() =>
        setScreen({ name: "auth", mode: "signup", from: "landing" })
      }
      logIn={() => setScreen({ name: "auth", mode: "login", from: "landing" })}
      explore={() => book("browse")}
      bookWash={() => book("garage")}
      myBookings={() => book("history")}
      openSettings={() => setScreen({ name: "settings" })}
    />
  );
}
