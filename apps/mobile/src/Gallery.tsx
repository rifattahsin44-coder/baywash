import { useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { selectionAsync } from "expo-haptics";
import LottieView from "lottie-react-native";
import { useReducedMotion } from "react-native-reanimated";
import * as UI from "@baywash/ui";
import { i18n } from "./translations";
import type { Language } from "@baywash/shared";
export function Gallery({
  language,
  dark,
  close,
}: {
  language: Language;
  dark: boolean;
  close: () => void;
}) {
  const [tab, setTab] = useState(0),
    [day, setDay] = useState(0),
    [slot, setSlot] = useState(-1),
    [rating, setRating] = useState(0),
    [count, setCount] = useState(1),
    [name, setName] = useState(""),
    [otp, setOtp] = useState(""),
    [overlay, setOverlay] = useState(""),
    [state, setState] = useState(0),
    [saved, setSaved] = useState(false),
    [compact, setCompact] = useState(false);
  const t = i18n.getFixedT(language),
    reduced = useReducedMotion(),
    p = UI.palettes[dark ? "dark" : "light"];
  const dates = Array.from({ length: 3 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });
  const times = ["09:00", "11:00", "14:00"];
  const select = (i: number) => {
    setSlot(i);
    setSaved(false);
    void selectionAsync().catch(() => undefined);
  };
  const dismiss = { label: t("close"), onPress: () => setOverlay("") };
  return (
    <UI.Theme.Provider value={dark ? "dark" : "light"}>
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: p.background,
          direction: language === "ar" ? "rtl" : "ltr",
        }}
      >
        <View style={{ paddingHorizontal: 20 }}>
          <UI.Button label={t("back")} onPress={close} variant="ghost" />
          <UI.Header title={t("gallery")} compact={compact} />
        </View>
        <ScrollView
          onScroll={(e) => setCompact(e.nativeEvent.contentOffset.y > 32)}
          scrollEventThrottle={32}
          contentContainerStyle={{ padding: 20, gap: 16 }}
        >
          <UI.TabBar
            labels={[t("controls"), t("feedback")]}
            index={tab}
            onSelect={setTab}
          />
          {tab === 0 ? (
            <>
              <UI.Card>
                <UI.Label heading>{t("details")}</UI.Label>
                <UI.TextField
                  label={t("name")}
                  value={name}
                  onChangeText={setName}
                />
                <UI.OTPInput
                  label={t("otp")}
                  value={otp}
                  onChangeText={setOtp}
                />
                <UI.MapPin label={t("bay")} />
                <UI.Stepper
                  value={count}
                  min={1}
                  max={5}
                  onChange={setCount}
                  label={t("quantity")}
                />
                <UI.Rating
                  value={rating}
                  onChange={setRating}
                  label={(count) => t("stars", { count })}
                />
              </UI.Card>
              <UI.CalendarPicker
                dates={dates}
                index={day}
                locale={language}
                onSelect={(i) => {
                  setDay(i);
                  select(-1);
                }}
              />
              <UI.ListItem
                label={t("sheet")}
                onPress={() => setOverlay("sheet")}
              />
              <UI.Button
                label={t("review")}
                disabled={slot < 0}
                onPress={() => setOverlay("review")}
              />
              <UI.Button
                label={t("clear")}
                variant="destructive"
                disabled={slot < 0}
                onPress={() => select(-1)}
              />
              {saved && <UI.Toast message={t("saved")} />}
            </>
          ) : (
            <>
              <UI.SegmentedControl
                labels={["loading", "empty", "error", "offline", "ready"].map(
                  (k) => t(k),
                )}
                index={state}
                onSelect={setState}
              />
              {state === 0 ? (
                <>
                  <LottieView
                    source={require("../assets/drop.json")}
                    autoPlay={!reduced}
                    loop={!reduced}
                    progress={reduced ? 0.5 : undefined}
                    style={{ width: 72, height: 72 }}
                  />
                  <UI.Skeleton label={t("loading")} />
                  <UI.Button label={t("loading")} loading onPress={() => {}} />
                </>
              ) : state === 1 ? (
                <UI.EmptyState
                  message={t("empty")}
                  action={{
                    label: t("sheet"),
                    onPress: () => setOverlay("sheet"),
                  }}
                />
              ) : state === 2 ? (
                <UI.ErrorState
                  message={t("error")}
                  action={{ label: t("retry"), onPress: () => setState(4) }}
                />
              ) : (
                <UI.Card>
                  <UI.Badge label={t(state === 3 ? "offline" : "ready")} />
                  <UI.SlotPicker
                    labels={times}
                    index={slot}
                    onSelect={select}
                  />
                  <UI.Avatar name={name || t("details")} />
                  <UI.Timeline
                    labels={["confirmed", "assigned", "completed"].map((k) =>
                      t(k),
                    )}
                    index={1}
                  />
                </UI.Card>
              )}
            </>
          )}
          <UI.BottomSheet visible={overlay === "sheet"} close={dismiss}>
            <UI.Label heading>{t("sheet")}</UI.Label>
            <UI.SlotPicker
              labels={times}
              index={slot}
              onSelect={(i) => {
                select(i);
                setOverlay("");
                setTab(0);
              }}
            />
          </UI.BottomSheet>
          <UI.Modal visible={overlay === "review"} close={dismiss}>
            <UI.Label heading>{t("review")}</UI.Label>
            <UI.Label>
              {dates[day]?.toLocaleDateString(language)} · {times[slot]}
            </UI.Label>
            <UI.Button
              label={t("save")}
              onPress={() => {
                setSaved(true);
                setOverlay("");
              }}
            />
          </UI.Modal>
        </ScrollView>
      </SafeAreaView>
    </UI.Theme.Provider>
  );
}
