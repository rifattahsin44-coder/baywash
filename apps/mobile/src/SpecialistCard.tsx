import { Text, View } from "react-native";
import { fonts, tokens, type Palette } from "@baywash/ui";

// Specialist work needs an assessment and the right equipment, so it is
// listed as coming soon rather than sold as a quick add-on.
const studio = [
  { en: "Machine polishing & paint correction", ar: "تلميع آلي وتصحيح الطلاء" },
  { en: "Ceramic coating", ar: "طلاء السيراميك" },
  { en: "Full seat & carpet extraction", ar: "غسيل عميق للمقاعد والسجاد" },
  { en: "Headlight restoration", ar: "تجديد المصابيح الأمامية" },
  { en: "Engine bay cleaning", ar: "تنظيف حجرة المحرك" },
  { en: "Odour treatment", ar: "معالجة الروائح" },
];

export function SpecialistCard({ c, ar }: { c: Palette; ar: boolean }) {
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  return (
    <View
      accessible
      accessibilityLabel={
        t("Detailing studio, coming soon: ", "استوديو التفصيل، قريباً: ") +
        studio.map((x) => (ar ? x.ar : x.en)).join(", ")
      }
      style={{
        marginTop: 10,
        borderRadius: tokens.radius.card,
        padding: 18,
        gap: 12,
        backgroundColor: c.background,
        borderWidth: 1,
        borderColor: c.hairline,
        borderStyle: "dashed",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <Text style={{ color: c.text, fontSize: 17, fontFamily: fonts.bold }}>
          {t("Detailing studio", "استوديو التفصيل")}
        </Text>
        <View
          style={{
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 4,
            backgroundColor: c.selected,
          }}
        >
          <Text
            style={{ color: c.accent, fontSize: 12, fontFamily: fonts.bold }}
          >
            {t("Coming soon", "قريباً")}
          </Text>
        </View>
      </View>
      <Text
        style={{
          color: c.secondary,
          fontSize: 14,
          lineHeight: 19,
          fontFamily: fonts.regular,
        }}
      >
        {t(
          "Specialist treatments, quoted after a quick assessment of your car.",
          "معالجات متخصصة تُسعّر بعد فحص سريع لسيارتك.",
        )}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {studio.map((x) => (
          <View
            key={x.en}
            style={{
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 6,
              backgroundColor: c.surface,
            }}
          >
            <Text
              style={{
                color: c.secondary,
                fontSize: 13,
                fontFamily: fonts.medium,
              }}
            >
              {ar ? x.ar : x.en}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
