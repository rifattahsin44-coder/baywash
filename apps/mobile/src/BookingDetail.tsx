import { useEffect, type ReactNode } from "react";
import { BackHandler, Platform, Pressable, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { vehicleColours } from "@baywash/shared";
import { Button, fonts, tokens, type Palette } from "@baywash/ui";
import { PageScroll } from "./PageScroll";

export type DetailBooking = {
  id: string;
  status: string;
  reference: string;
  service: string;
  includes: string[];
  addons: string[];
  date: string; // "Sunday 14 December"
  window: string; // "10:00 – 11:35"
  duration: string; // "1 h 35 min"
  bookedOn: string;
  car: {
    name: string;
    plate: string;
    size: string;
    colour: string | null;
  } | null;
  place: { area: string; detail: string } | null;
  net: string;
  vat: string;
  total: string;
  upcoming: boolean;
};

const steps = [
  "confirmed",
  "assigned",
  "on_the_way",
  "in_progress",
  "completed",
];

/**
 * One booking in full: progress, car, place, what was done, and the receipt.
 * Slides up over My bookings; back (button or Android key) returns to the list.
 */
export function BookingDetail({
  c,
  ar,
  b,
  statusName,
  close,
  bookAgain,
  change,
}: {
  c: Palette;
  ar: boolean;
  b: DetailBooking;
  statusName: (status: string) => string;
  close: () => void;
  bookAgain: () => void;
  /** "Change or cancel" panel, only while the booking may still change. */
  change?: ReactNode;
}) {
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [close]);

  const cancelled = b.status === "cancelled";
  const reached = Math.max(0, steps.indexOf(b.status));
  const swatch = vehicleColours.find(
    (x) => x.id === b.car?.colour || x.en.toLowerCase() === b.car?.colour,
  );

  const card = (title: string, body: ReactNode, delay: number) => (
    <Animated.View
      entering={FadeInDown.delay(delay).duration(260)}
      style={{
        borderRadius: tokens.radius.card,
        backgroundColor: c.surface,
        padding: 18,
        gap: 10,
      }}
    >
      <Text
        style={{
          color: c.secondary,
          fontSize: 12,
          letterSpacing: 0.6,
          fontFamily: fonts.semibold,
        }}
      >
        {title.toUpperCase()}
      </Text>
      {body}
    </Animated.View>
  );
  const line = (label: string, value: string, strong = false) => (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <Text
        style={{
          color: strong ? c.text : c.secondary,
          fontSize: strong ? 17 : 15,
          fontFamily: strong ? fonts.bold : fonts.regular,
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          color: strong ? c.accent : c.text,
          fontSize: strong ? 17 : 15,
          fontFamily: strong ? fonts.bold : fonts.medium,
        }}
      >
        {value}
      </Text>
    </View>
  );
  const bullet = (text: string, key: string, extra = false) => (
    <View key={key} style={{ flexDirection: "row", gap: 10 }}>
      <View
        style={{
          width: 18,
          height: 18,
          marginTop: 2,
          borderRadius: 9,
          backgroundColor: extra ? c.highlight : c.selected,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: 8,
            height: 4,
            marginTop: -2,
            borderLeftWidth: 2,
            borderBottomWidth: 2,
            borderColor: extra ? c.onAccent : c.accent,
            transform: [{ rotate: "-45deg" }],
          }}
        />
      </View>
      <Text
        style={{
          flex: 1,
          color: c.text,
          fontSize: 15,
          lineHeight: 21,
          fontFamily: fonts.regular,
        }}
      >
        {text}
      </Text>
    </View>
  );

  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      style={{ flex: 1, backgroundColor: c.background }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingVertical: 8,
        }}
      >
        <Pressable
          testID="detail-back"
          accessibilityRole="button"
          accessibilityLabel={t("Back to my bookings", "العودة إلى حجوزاتي")}
          onPress={close}
          hitSlop={8}
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: pressed ? c.selected : c.surface,
          })}
        >
          <Text
            accessible={false}
            style={{ color: c.text, fontSize: 20, fontFamily: fonts.semibold }}
          >
            {ar ? "→" : "←"}
          </Text>
        </Pressable>
        <Text
          style={{ color: c.secondary, fontSize: 14, fontFamily: fonts.medium }}
        >
          {b.reference}
        </Text>
      </View>

      <PageScroll
        contentContainerStyle={{ padding: 24, paddingTop: 8, gap: 14 }}
      >
        {/* Hero */}
        <Animated.View
          entering={FadeInDown.duration(280)}
          style={{
            borderRadius: tokens.radius.sheet,
            backgroundColor: c.accent,
            padding: 22,
            gap: 6,
          }}
        >
          <View
            style={{
              alignSelf: "flex-start",
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 4,
              backgroundColor: "rgba(255,255,255,0.18)",
            }}
          >
            <Text
              style={{
                color: c.onAccent,
                fontSize: 13,
                fontFamily: fonts.semibold,
              }}
            >
              {statusName(b.status)}
            </Text>
          </View>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={1.3}
            style={{
              color: c.onAccent,
              fontSize: 26,
              lineHeight: 31,
              fontFamily: fonts.bold,
              marginTop: 6,
            }}
          >
            {b.service}
          </Text>
          <Text
            style={{
              color: c.onAccent,
              opacity: 0.92,
              fontSize: 16,
              fontFamily: fonts.medium,
            }}
          >
            {b.date}
          </Text>
          <Text
            style={{
              color: c.onAccent,
              opacity: 0.85,
              fontSize: 15,
              fontFamily: fonts.regular,
            }}
          >
            {b.window + " · " + b.duration}
          </Text>
        </Animated.View>

        {/* Progress */}
        {card(
          t("Progress", "التقدّم"),
          cancelled ? (
            <Text
              style={{ color: c.text, fontSize: 15, fontFamily: fonts.medium }}
            >
              {t(
                "This booking was cancelled. You were not charged.",
                "تم إلغاء هذا الحجز. لم يتم تحصيل أي مبلغ.",
              )}
            </Text>
          ) : (
            <View style={{ gap: 0 }}>
              {steps.map((step, i) => {
                const done = i <= reached;
                const current = i === reached;
                return (
                  <View key={step} style={{ flexDirection: "row", gap: 12 }}>
                    <View style={{ alignItems: "center", width: 18 }}>
                      <View
                        style={{
                          width: current ? 18 : 12,
                          height: current ? 18 : 12,
                          marginTop: current ? 1 : 4,
                          borderRadius: 9,
                          backgroundColor: done ? c.accent : c.background,
                          borderWidth: done ? 0 : 2,
                          borderColor: c.hairline,
                        }}
                      />
                      {i < steps.length - 1 && (
                        <View
                          style={{
                            width: 2,
                            flex: 1,
                            minHeight: 18,
                            backgroundColor:
                              i < reached ? c.accent : c.hairline,
                          }}
                        />
                      )}
                    </View>
                    <Text
                      style={{
                        flex: 1,
                        paddingBottom: 14,
                        color: done ? c.text : c.secondary,
                        fontSize: 15,
                        fontFamily: current ? fonts.bold : fonts.regular,
                      }}
                    >
                      {statusName(step)}
                    </Text>
                  </View>
                );
              })}
            </View>
          ),
          60,
        )}

        {/* Car */}
        {b.car &&
          card(
            t("Your car", "سيارتك"),
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: swatch?.hex ?? c.selected,
                  // A clear outline so white and silver cars still show.
                  borderWidth: 1.5,
                  borderColor: c.border,
                }}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={{
                    color: c.text,
                    fontSize: 17,
                    fontFamily: fonts.semibold,
                  }}
                >
                  {b.car.name}
                </Text>
                <Text
                  style={{
                    color: c.secondary,
                    fontSize: 14,
                    fontFamily: fonts.regular,
                  }}
                >
                  {b.car.plate + " · " + b.car.size}
                </Text>
              </View>
            </View>,
            100,
          )}

        {/* Place */}
        {b.place &&
          card(
            t("Parking spot", "الموقف"),
            <View style={{ gap: 2 }}>
              <Text
                style={{
                  color: c.text,
                  fontSize: 17,
                  fontFamily: fonts.semibold,
                }}
              >
                {b.place.area}
              </Text>
              <Text
                style={{
                  color: c.secondary,
                  fontSize: 14,
                  fontFamily: fonts.regular,
                }}
              >
                {b.place.detail}
              </Text>
            </View>,
            140,
          )}

        {/* What was done */}
        {card(
          t("What's included", "ما يشمله"),
          <View style={{ gap: 10 }}>
            {b.includes.map((x, i) => bullet(x, "i" + i))}
            {b.addons.map((x, i) =>
              bullet(t("Add-on: ", "إضافة: ") + x, "a" + i, true),
            )}
            {b.includes.length + b.addons.length === 0 &&
              bullet(b.service, "only")}
          </View>,
          180,
        )}

        {/* Receipt */}
        {card(
          t("Receipt", "الإيصال"),
          <View style={{ gap: 10 }}>
            {line(t("Subtotal", "المجموع الفرعي"), b.net)}
            {line(t("VAT (5%)", "ضريبة القيمة المضافة (5%)"), b.vat)}
            <View style={{ height: 1, backgroundColor: c.hairline }} />
            {line(t("Total", "الإجمالي"), b.total, true)}
            <Text
              style={{
                color: c.secondary,
                fontSize: 13,
                fontFamily: fonts.regular,
              }}
            >
              {t(
                "Paid in cash to your BayWash team",
                "الدفع نقداً لفريق BayWash",
              ) +
                " · " +
                t("Booked ", "تاريخ الحجز ") +
                b.bookedOn}
            </Text>
          </View>,
          220,
        )}

        {/* Change or cancel: at the end, after the customer has seen everything. */}
        {change}

        <Animated.View entering={FadeInDown.delay(260).duration(260)}>
          <Button
            testID="book-again"
            label={t("Book this again", "احجز هذا مجدداً")}
            variant={b.upcoming ? "secondary" : "primary"}
            onPress={bookAgain}
          />
        </Animated.View>
      </PageScroll>
    </Animated.View>
  );
}
