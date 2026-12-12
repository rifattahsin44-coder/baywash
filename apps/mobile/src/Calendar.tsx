import { memo, useMemo, useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
} from "react-native-reanimated";
import { fonts, tokens, type Palette } from "@baywash/ui";
import {
  dubaiMinutes,
  hhmm,
  monthCells,
  monthsBetween,
  parseDay as parse,
} from "@baywash/shared";

export type CalendarDay = { day: string; open: boolean; free: number };
export type TimeOption = { starts_at: string; available: boolean };

const soft = (light: boolean) => (light ? "#B6C4C5" : "#5B6E70");
const amber = "#A35A00";

function vibrate(kind: "pick" | "warn") {
  const job =
    kind === "pick"
      ? Haptics.selectionAsync()
      : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  void job.catch(() => undefined);
}

/**
 * Month calendar plus time picker. Closed days (Fridays, holidays) and fully
 * booked days are visible but can't be chosen; booked times stay on screen so
 * customers understand why, and tapping one explains it.
 */
export const Calendar = memo(function Calendar({
  c,
  dark,
  ar,
  days,
  times,
  day,
  start,
  minutes,
  today,
  onDay,
  onTime,
}: {
  c: Palette;
  dark: boolean;
  ar: boolean;
  days: CalendarDay[] | null;
  times: TimeOption[] | null;
  day: string;
  start: string;
  minutes: number | null;
  today: string;
  onDay: (day: string) => void;
  onTime: (start: string) => void;
}) {
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const locale = ar ? "ar-AE" : "en-GB";
  // Day circles fit seven across on every phone (page and card padding = 72).
  const { width } = useWindowDimensions();
  const dot = Math.max(32, Math.min(44, Math.floor((width - 72) / 7) - 2));
  const byDay = useMemo(
    () => new Map((days ?? []).map((x) => [x.day, x])),
    [days],
  );
  const first = days?.[0]?.day ?? today;
  const last = days?.at(-1)?.day ?? today;
  const [month, setMonth] = useState(() => (day || today).slice(0, 7));
  const [warning, setWarning] = useState("");

  const months = useMemo(() => monthsBetween(first, last), [first, last]);
  const monthIndex = Math.max(0, months.indexOf(month));
  const shown = months[monthIndex] ?? month;

  // Weeks start on Monday, as on UAE calendars.
  const cells = useMemo(() => monthCells(shown), [shown]);

  const weekdays = useMemo(
    () =>
      // 2024-01-01 was a Monday.
      Array.from({ length: 7 }, (_, i) =>
        new Intl.DateTimeFormat(locale, {
          weekday: "narrow",
          timeZone: "UTC",
        }).format(parse("2024-01-0" + (i + 1))),
      ),
    [locale],
  );
  const monthName = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(parse(shown + "-01"));
  const longDay = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }).format(parse(value));
  const clock = (at: string) => hhmm(dubaiMinutes(at));

  const groups = useMemo(() => {
    const list = times ?? [];
    return [
      { id: "morning", en: "Morning", ar: "صباحاً", from: 0, to: 720 },
      {
        id: "afternoon",
        en: "Afternoon",
        ar: "بعد الظهر",
        from: 720,
        to: 1020,
      },
      { id: "evening", en: "Evening", ar: "مساءً", from: 1020, to: 1440 },
    ]
      .map((g) => ({
        ...g,
        items: list.filter((x) => {
          const m = dubaiMinutes(x.starts_at);
          return m >= g.from && m < g.to;
        }),
      }))
      .filter((g) => g.items.length > 0);
  }, [times]);
  const freeCount = (times ?? []).filter((x) => x.available).length;
  const selectedDay = byDay.get(day);

  const arrow = (dir: -1 | 1) => {
    const target = months[monthIndex + dir];
    const enabled = !!target;
    return (
      <Pressable
        testID={dir < 0 ? "month-previous" : "month-next"}
        accessibilityRole="button"
        accessibilityLabel={
          dir < 0
            ? t("Previous month", "الشهر السابق")
            : t("Next month", "الشهر التالي")
        }
        accessibilityState={{ disabled: !enabled }}
        onPress={() => {
          if (!target) return;
          vibrate("pick");
          setMonth(target);
        }}
        hitSlop={8}
        style={({ pressed }) => ({
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: pressed && enabled ? c.selected : "transparent",
          opacity: enabled ? 1 : 0.3,
        })}
      >
        <Text
          accessible={false}
          style={{ color: c.accent, fontSize: 22, fontFamily: fonts.semibold }}
        >
          {dir < 0 !== ar ? "‹" : "›"}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={{ gap: 18 }}>
      {/* Month card */}
      <View
        style={{
          borderRadius: tokens.radius.card,
          backgroundColor: c.background,
          borderWidth: 1,
          borderColor: c.hairline,
          paddingHorizontal: 12,
          paddingTop: 12,
          paddingBottom: 14,
          shadowColor: "#000",
          shadowOpacity: dark ? 0 : 0.05,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 4 },
          elevation: dark ? 0 : 2,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 4,
            marginBottom: 8,
          }}
        >
          <Text
            accessibilityRole="header"
            style={{ color: c.text, fontSize: 18, fontFamily: fonts.bold }}
          >
            {monthName}
          </Text>
          <View style={{ flexDirection: "row", gap: 4 }}>
            {arrow(-1)}
            {arrow(1)}
          </View>
        </View>
        <View style={{ flexDirection: "row" }}>
          {weekdays.map((w, i) => (
            <Text
              key={i}
              accessible={false}
              style={{
                flex: 1,
                textAlign: "center",
                color: i === 4 ? soft(!dark) : c.secondary,
                fontSize: 12,
                fontFamily: fonts.semibold,
                paddingVertical: 6,
              }}
            >
              {w}
            </Text>
          ))}
        </View>
        {Array.from({ length: cells.length / 7 }, (_, row) => (
          <View key={row} style={{ flexDirection: "row" }}>
            {cells.slice(row * 7, row * 7 + 7).map((value, i) => {
              if (!value)
                return <View key={i} style={{ flex: 1, height: dot + 4 }} />;
              const info = byDay.get(value);
              const loading = !days;
              const open = !!info?.open;
              const free = info?.free ?? 0;
              const bookable = open && free > 0;
              const selected = value === day;
              const isToday = value === today;
              const label =
                longDay(value) +
                ", " +
                (!info
                  ? t("not available", "غير متاح")
                  : !open
                    ? t("closed", "مغلق")
                    : free === 0
                      ? t("fully booked", "محجوز بالكامل")
                      : free + t(" times free", " موعد متاح"));
              return (
                <View key={i} style={{ flex: 1, alignItems: "center" }}>
                  <Pressable
                    testID={"day-" + value}
                    accessibilityRole="radio"
                    accessibilityLabel={label}
                    accessibilityState={{
                      checked: selected,
                      disabled: !bookable,
                    }}
                    onPress={() => {
                      if (!bookable) {
                        vibrate("warn");
                        setWarning(
                          !info
                            ? t(
                                "Bookings open up to 30 days ahead.",
                                "يمكن الحجز حتى 30 يوماً مقدماً.",
                              )
                            : !open
                              ? t(
                                  "We're closed on Fridays and public holidays.",
                                  "نحن مغلقون أيام الجمعة والعطل الرسمية.",
                                )
                              : t(
                                  "This day is fully booked. Please choose another day.",
                                  "هذا اليوم محجوز بالكامل. يرجى اختيار يوم آخر.",
                                ),
                        );
                        return;
                      }
                      setWarning("");
                      if (!selected) {
                        vibrate("pick");
                        onDay(value);
                      }
                    }}
                    style={{
                      width: dot,
                      height: dot,
                      borderRadius: dot / 2,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: selected ? c.accent : "transparent",
                      borderWidth: isToday && !selected ? 1.5 : 0,
                      borderColor: c.highlight,
                    }}
                  >
                    <Text
                      style={{
                        color: selected
                          ? c.onAccent
                          : bookable || loading
                            ? c.text
                            : soft(!dark),
                        fontSize: 16,
                        fontFamily:
                          selected || bookable ? fonts.semibold : fonts.regular,
                        textDecorationLine:
                          info && open && free === 0 ? "line-through" : "none",
                      }}
                    >
                      {new Intl.DateTimeFormat(locale, {
                        day: "numeric",
                        timeZone: "UTC",
                      }).format(parse(value))}
                    </Text>
                  </Pressable>
                  {/* Availability dot: teal = plenty, amber = filling up. */}
                  <View
                    style={{
                      width: 4,
                      height: 4,
                      borderRadius: 2,
                      marginTop: 1,
                      marginBottom: 3,
                      backgroundColor:
                        bookable && !selected
                          ? free <= 4
                            ? amber
                            : c.highlight
                          : "transparent",
                    }}
                  />
                </View>
              );
            })}
          </View>
        ))}
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 14,
            paddingHorizontal: 6,
            paddingTop: 6,
          }}
        >
          {[
            { color: c.highlight, text: t("Available", "متاح") },
            { color: amber, text: t("Filling up", "يمتلئ") },
            { color: soft(!dark), text: t("Closed or full", "مغلق أو ممتلئ") },
          ].map((k) => (
            <View
              key={k.text}
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: k.color,
                }}
              />
              <Text
                style={{
                  color: c.secondary,
                  fontSize: 12,
                  fontFamily: fonts.medium,
                }}
              >
                {k.text}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {warning ? (
        <Animated.View
          entering={FadeIn.duration(160)}
          exiting={FadeOut.duration(120)}
        >
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={{
              color: c.text,
              fontSize: 14,
              lineHeight: 20,
              fontFamily: fonts.medium,
              backgroundColor: c.selected,
              borderRadius: 14,
              paddingHorizontal: 14,
              paddingVertical: 10,
              overflow: "hidden",
            }}
          >
            {warning}
          </Text>
        </Animated.View>
      ) : null}

      {/* Times for the chosen day */}
      {selectedDay?.open ? (
        <Animated.View
          layout={LinearTransition.duration(180)}
          style={{ gap: 14 }}
        >
          <View style={{ gap: 2 }}>
            <Text
              accessibilityRole="header"
              style={{ color: c.text, fontSize: 20, fontFamily: fonts.bold }}
            >
              {day === today ? t("Today", "اليوم") + " · " : ""}
              {longDay(day)}
            </Text>
            <Text
              style={{
                color: c.secondary,
                fontSize: 14,
                fontFamily: fonts.regular,
              }}
            >
              {times === null
                ? t("Checking live availability…", "جارٍ التحقق من المواعيد…")
                : freeCount === 0
                  ? t("Fully booked", "محجوز بالكامل")
                  : (freeCount === 1
                      ? t("1 time available", "موعد واحد متاح")
                      : freeCount + t(" times available", " مواعيد متاحة")) +
                    (minutes
                      ? " · " +
                        t("about ", "حوالي ") +
                        (minutes >= 60
                          ? Math.floor(minutes / 60) +
                            t(" h", " س") +
                            (minutes % 60
                              ? " " + (minutes % 60) + t(" min", " د")
                              : "")
                          : minutes + t(" min", " د"))
                      : "")}
            </Text>
          </View>
          {times === null ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {Array.from({ length: 9 }, (_, i) => (
                <View
                  key={i}
                  style={{
                    width: "30%",
                    flexGrow: 1,
                    height: 52,
                    borderRadius: tokens.radius.control,
                    backgroundColor: c.surface,
                  }}
                />
              ))}
            </View>
          ) : (
            groups.map((g) => (
              <View key={g.id} style={{ gap: 10 }}>
                <Text
                  style={{
                    color: c.secondary,
                    fontSize: 13,
                    letterSpacing: 0.6,
                    fontFamily: fonts.semibold,
                  }}
                >
                  {(ar ? g.ar : g.en).toUpperCase()}
                </Text>
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}
                >
                  {g.items.map((x) => {
                    const selected = x.starts_at === start;
                    const at = clock(x.starts_at);
                    return (
                      <Pressable
                        key={x.starts_at}
                        testID={
                          (x.available ? "time-" : "booked-") +
                          at.replace(":", "")
                        }
                        accessibilityRole="radio"
                        accessibilityLabel={
                          at + (x.available ? "" : ", " + t("booked", "محجوز"))
                        }
                        accessibilityState={{
                          checked: selected,
                          disabled: !x.available,
                        }}
                        onPress={() => {
                          if (!x.available) {
                            vibrate("warn");
                            setWarning(
                              t(
                                at +
                                  " is already booked. Please choose another time.",
                                "الموعد " +
                                  at +
                                  " محجوز. يرجى اختيار موعد آخر.",
                              ),
                            );
                            return;
                          }
                          setWarning("");
                          vibrate("pick");
                          onTime(x.starts_at);
                        }}
                        style={({ pressed }) => ({
                          width: "30%",
                          flexGrow: 1,
                          maxWidth: "32%",
                          height: 52,
                          borderRadius: tokens.radius.control,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: selected
                            ? c.accent
                            : !x.available
                              ? c.surface
                              : pressed
                                ? c.selected
                                : c.background,
                          borderWidth: selected ? 0 : 1,
                          borderColor: x.available ? c.hairline : "transparent",
                        })}
                      >
                        <Text
                          style={{
                            color: selected
                              ? c.onAccent
                              : x.available
                                ? c.text
                                : soft(!dark),
                            fontSize: 16,
                            fontFamily: x.available
                              ? fonts.semibold
                              : fonts.regular,
                            textDecorationLine: x.available
                              ? "none"
                              : "line-through",
                          }}
                        >
                          {at}
                        </Text>
                        {!x.available && (
                          <Text
                            accessible={false}
                            style={{
                              color: soft(!dark),
                              fontSize: 10,
                              fontFamily: fonts.medium,
                              marginTop: -1,
                            }}
                          >
                            {t("Booked", "محجوز")}
                          </Text>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))
          )}
          {start && minutes ? (
            <Text
              style={{
                color: c.secondary,
                fontSize: 14,
                fontFamily: fonts.regular,
                textAlign: "center",
              }}
            >
              {t("Your team arrives at ", "يصل فريقك الساعة ") +
                clock(start) +
                t(" and finishes around ", " وينتهي حوالي ") +
                hhmm(dubaiMinutes(start) + minutes)}
            </Text>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
});
