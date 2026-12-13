import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { Button, fonts, tokens, type Palette } from "@baywash/ui";

type Time = { starts_at: string; available: boolean };

/** What the booking detail page needs to let a customer change a booking. */
export type ChangeApi = {
  until: number; // ms timestamp: last moment a change is allowed
  current: string; // current start time (ISO)
  days: string[]; // Dubai days the customer may move to (YYYY-MM-DD)
  times: (day: string) => Promise<Time[]>;
  move: (start: string) => Promise<void>;
  cancel: () => Promise<void>;
};

/**
 * "Changed your mind?" panel: change the time or cancel, only during the short
 * window after booking. The server enforces the same rules; this panel simply
 * disappears when the window closes.
 */
export function ChangeBooking({
  c,
  ar,
  api,
  clock,
  dayLabel,
}: {
  c: Palette;
  ar: boolean;
  api: ChangeApi;
  clock: (date: string) => string;
  dayLabel: (day: string) => string;
}) {
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const [now, setNow] = useState(() => Date.now());
  const [mode, setMode] = useState<"idle" | "move" | "cancel">("idle");
  // Open on the booking's own day (Dubai time), so nearby times show first.
  const [day, setDay] = useState(() => {
    const own = new Date(Date.parse(api.current) + 4 * 3600000)
      .toISOString()
      .slice(0, 10);
    return api.days.includes(own) ? own : (api.days[0] ?? "");
  });
  const [loaded, setLoaded] = useState<{ day: string; list: Time[] } | null>(
    null,
  );
  const [pick, setPick] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Keep the countdown honest; the panel closes itself when time is up.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (mode !== "move" || !day) return;
    let active = true;
    api
      .times(day)
      .then((list) => active && setLoaded({ day, list }))
      .then(undefined, (e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
    // api is rebuilt on every parent render; only a new day or mode refetches.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, day]);

  const left = Math.ceil((api.until - now) / 60000);
  if (left <= 0) return null;
  // "Tomorrow, 09:00" and "1 hour": the deadline in the customer's words.
  const untilIso = new Date(api.until).toISOString();
  const untilDay = new Date(api.until + 4 * 3600000).toISOString().slice(0, 10);
  const deadline = dayLabel(untilDay) + t(", ", "، ") + clock(untilIso);
  const gap = Math.round((Date.parse(api.current) - api.until) / 60000);
  const before =
    gap % 60 === 0
      ? gap === 60
        ? t("1 hour", "ساعة")
        : gap / 60 + t(" hours", " ساعات")
      : gap + t(" min", " دقيقة");
  const times =
    loaded && loaded.day === day
      ? loaded.list.filter((x) => x.available && x.starts_at !== api.current)
      : null;

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
      setMode("idle");
      setPick("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const chip = (
    label: string,
    on: boolean,
    onPress: () => void,
    testID: string,
  ) => (
    <Pressable
      key={testID}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: 16,
        borderRadius: 999,
        justifyContent: "center",
        borderWidth: 1,
        borderColor: on ? c.accent : c.hairline,
        backgroundColor: on ? c.accent : pressed ? c.selected : c.background,
      })}
    >
      <Text
        style={{
          color: on ? c.onAccent : c.text,
          fontSize: 15,
          fontFamily: fonts.semibold,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );

  return (
    <Animated.View
      testID="change-booking"
      entering={FadeInDown.delay(40).duration(260)}
      style={{
        borderRadius: tokens.radius.card,
        borderWidth: 1,
        borderColor: c.accent,
        backgroundColor: c.background,
        padding: 18,
        gap: 12,
      }}
    >
      <View style={{ gap: 4 }}>
        <Text style={{ color: c.text, fontSize: 17, fontFamily: fonts.bold }}>
          {t("Changed your mind?", "غيّرت رأيك؟")}
        </Text>
        <Text
          style={{
            color: c.secondary,
            fontSize: 14,
            lineHeight: 20,
            fontFamily: fonts.regular,
          }}
        >
          {left <= 90
            ? t(
                `You can change the time or cancel until ${deadline} (${left} min left).`,
                `يمكنك تغيير الوقت أو الإلغاء حتى ${deadline} (متبقٍ ${left} د).`,
              )
            : t(
                `You can change the time or cancel until ${deadline}, ${before} before your wash.`,
                `يمكنك تغيير الوقت أو الإلغاء حتى ${deadline}، أي قبل موعد الغسيل بـ${before}.`,
              )}
        </Text>
      </View>

      {mode === "idle" && (
        <View style={{ gap: 10 }}>
          <Button
            testID="change-time"
            label={t("Change time", "تغيير الوقت")}
            variant="secondary"
            onPress={() => {
              setError("");
              setMode("move");
            }}
          />
          <Button
            testID="cancel-booking"
            label={t("Cancel booking", "إلغاء الحجز")}
            variant="ghost"
            onPress={() => {
              setError("");
              setMode("cancel");
            }}
          />
        </View>
      )}

      {mode === "cancel" && (
        <Animated.View entering={FadeIn.duration(180)} style={{ gap: 10 }}>
          <Text
            style={{ color: c.text, fontSize: 15, fontFamily: fonts.medium }}
          >
            {t(
              "Cancel this booking? You won't be charged.",
              "هل تريد إلغاء هذا الحجز؟ لن يتم تحصيل أي مبلغ.",
            )}
          </Text>
          <Button
            testID="confirm-cancel"
            label={t("Yes, cancel booking", "نعم، ألغِ الحجز")}
            variant="destructive"
            loading={busy}
            onPress={() => void run(api.cancel)}
          />
          <Button
            testID="keep-booking"
            label={t("Keep my booking", "أبقِ الحجز")}
            variant="secondary"
            disabled={busy}
            onPress={() => setMode("idle")}
          />
        </Animated.View>
      )}

      {mode === "move" && (
        <Animated.View entering={FadeIn.duration(180)} style={{ gap: 12 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {api.days.map((x) =>
              chip(
                dayLabel(x),
                x === day,
                () => {
                  setDay(x);
                  setPick("");
                },
                "move-day-" + x,
              ),
            )}
          </ScrollView>
          {times === null ? (
            <Text
              style={{
                color: c.secondary,
                fontSize: 14,
                fontFamily: fonts.regular,
              }}
            >
              {t("Checking free times…", "جارٍ البحث عن أوقات متاحة…")}
            </Text>
          ) : times.length === 0 ? (
            <Text
              style={{
                color: c.secondary,
                fontSize: 14,
                fontFamily: fonts.regular,
              }}
            >
              {t(
                "No free times that day. Try another day.",
                "لا توجد أوقات متاحة في هذا اليوم. جرّب يوماً آخر.",
              )}
            </Text>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {times.map((x) =>
                chip(
                  clock(x.starts_at),
                  x.starts_at === pick,
                  () => setPick(x.starts_at),
                  "move-time-" + clock(x.starts_at),
                ),
              )}
            </View>
          )}
          <Button
            testID="confirm-move"
            label={
              pick
                ? t("Move to ", "النقل إلى ") +
                  dayLabel(day) +
                  t(", ", "، ") +
                  clock(pick)
                : t("Pick a new time", "اختر وقتاً جديداً")
            }
            disabled={!pick}
            loading={busy}
            onPress={() => void run(() => api.move(pick))}
          />
          <Button
            testID="keep-time"
            label={t("Keep current time", "أبقِ الوقت الحالي")}
            variant="ghost"
            disabled={busy}
            onPress={() => {
              setMode("idle");
              setPick("");
            }}
          />
        </Animated.View>
      )}

      {!!error && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: "#A02939", fontSize: 14, fontFamily: fonts.medium }}
        >
          {error}
        </Text>
      )}
    </Animated.View>
  );
}
