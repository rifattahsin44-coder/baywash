import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  emirates,
  formatPlate,
  searchMakes,
  searchModels,
  sizeFor,
  vehicleColours,
  vehicleSizes,
  type Emirate,
  type VehicleSize,
} from "@baywash/shared";
import { Button, fonts, tokens, type Palette } from "@baywash/ui";

export type NewVehicle = {
  make: string;
  model: string;
  size: VehicleSize;
  colour: string;
  plate: string;
};

type Stage = "make" | "model" | "details";

/**
 * Add a vehicle in three short screens: brand, model, then colour and plate.
 * Listed cars need no typing; anything else can be typed by hand.
 */
export function VehicleForm({
  c,
  ar,
  busy,
  save,
  sizeName,
  sizeHint,
}: {
  c: Palette;
  ar: boolean;
  busy: boolean;
  save: (vehicle: NewVehicle) => void;
  sizeName: (size: string) => string;
  sizeHint: (size: string) => string;
}) {
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const [stage, setStage] = useState<Stage>("make");
  const [query, setQuery] = useState("");
  const [manual, setManual] = useState(false);
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [size, setSize] = useState<VehicleSize | null>(null);
  const [changeSize, setChangeSize] = useState(false);
  const [colour, setColour] = useState<string>("white");
  const [emirate, setEmirate] = useState<Emirate>("DXB");
  const [code, setCode] = useState("");
  const [number, setNumber] = useState("");
  const [error, setError] = useState("");

  const heading = (text: string) => (
    <Text
      accessibilityRole="header"
      style={{ color: c.text, fontSize: 17, fontFamily: fonts.semibold }}
    >
      {text}
    </Text>
  );
  const search = (placeholder: string) => (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        minHeight: 52,
        borderRadius: tokens.radius.control,
        backgroundColor: c.surface,
        paddingHorizontal: 16,
        gap: 10,
      }}
    >
      <View
        accessible={false}
        style={{
          width: 14,
          height: 14,
          borderRadius: 7,
          borderWidth: 2,
          borderColor: c.secondary,
        }}
      />
      <TextInput
        testID="vehicle-search"
        accessibilityLabel={placeholder}
        value={query}
        onChangeText={setQuery}
        placeholder={placeholder}
        placeholderTextColor={c.secondary}
        autoCorrect={false}
        style={{
          flex: 1,
          minHeight: 50,
          color: c.text,
          fontSize: 16,
          fontFamily: fonts.regular,
          textAlign: ar ? "right" : "left",
        }}
      />
    </View>
  );
  const link = (label: string, onPress: () => void, id: string) => (
    <Pressable
      testID={id}
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={8}
      style={{ minHeight: 44, justifyContent: "center" }}
    >
      <Text
        style={{ color: c.accent, fontSize: 15, fontFamily: fonts.semibold }}
      >
        {label}
      </Text>
    </Pressable>
  );
  const textField = (
    id: string,
    label: string,
    value: string,
    onChange: (v: string) => void,
    extra: React.ComponentProps<typeof TextInput> = {},
  ) => (
    <View style={{ gap: 6, flex: 1 }}>
      <Text style={{ color: c.text, fontSize: 14, fontFamily: fonts.medium }}>
        {label}
      </Text>
      <TextInput
        testID={id}
        accessibilityLabel={label}
        value={value}
        onChangeText={(v) => {
          onChange(v);
          setError("");
        }}
        placeholderTextColor={c.secondary}
        style={{
          minHeight: 56,
          borderRadius: tokens.radius.control,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.background,
          paddingHorizontal: 16,
          color: c.text,
          fontSize: 17,
          fontFamily: fonts.regular,
        }}
        {...extra}
      />
    </View>
  );
  const sizeTiles = (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {vehicleSizes.map((s) => {
        const selected = size === s;
        return (
          <Pressable
            key={s}
            testID={"size-" + s}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => {
              setSize(s);
              setError("");
            }}
            style={{
              width: "47%",
              flexGrow: 1,
              minHeight: 76,
              borderRadius: tokens.radius.control,
              padding: 14,
              gap: 4,
              borderWidth: selected ? 2 : 1,
              borderColor: selected ? c.accent : c.hairline,
              backgroundColor: selected ? c.selected : c.surface,
            }}
          >
            <Text
              style={{ color: c.text, fontSize: 16, fontFamily: fonts.bold }}
            >
              {sizeName(s)}
            </Text>
            <Text
              style={{
                color: c.secondary,
                fontSize: 13,
                lineHeight: 17,
                fontFamily: fonts.regular,
              }}
            >
              {sizeHint(s)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  // Step 1: brand.
  if (stage === "make") {
    const makes = searchMakes(query);
    const popular = query ? [] : makes.filter((m) => m.popular);
    const rest = query ? makes : makes.filter((m) => !m.popular);
    const tile = (name: string) => (
      <Pressable
        key={name}
        testID={"make-" + name}
        accessibilityRole="button"
        onPress={() => {
          setMake(name);
          setQuery("");
          setStage("model");
        }}
        style={({ pressed }) => ({
          width: "31%",
          flexGrow: 1,
          minHeight: 92,
          borderRadius: tokens.radius.control,
          padding: 12,
          gap: 8,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: pressed ? c.selected : c.surface,
          borderWidth: 1,
          borderColor: pressed ? c.accent : c.hairline,
        })}
      >
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: c.background,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{ color: c.accent, fontSize: 16, fontFamily: fonts.bold }}
          >
            {name.slice(0, 1)}
          </Text>
        </View>
        <Text
          numberOfLines={2}
          style={{
            color: c.text,
            fontSize: 14,
            textAlign: "center",
            fontFamily: fonts.semibold,
          }}
        >
          {name === "Motorbike" ? t("Motorbike", "دراجة نارية") : name}
        </Text>
      </Pressable>
    );
    if (manual)
      return (
        <View style={{ gap: 14 }}>
          {heading(t("Type your vehicle", "اكتب بيانات سيارتك"))}
          <View style={{ flexDirection: "row", gap: 12 }}>
            {textField("make", t("Make", "الشركة"), make, setMake, {
              placeholder: "Toyota",
            })}
            {textField("model", t("Model", "الطراز"), model, setModel, {
              placeholder: "Corolla",
            })}
          </View>
          {heading(t("Vehicle size", "فئة السيارة"))}
          {sizeTiles}
          {error ? (
            <Text
              accessibilityRole="alert"
              style={{
                color: "#8A1F2E",
                fontSize: 15,
                fontFamily: fonts.medium,
              }}
            >
              {error}
            </Text>
          ) : null}
          <Button
            testID="manual-continue"
            label={t("Continue", "متابعة")}
            onPress={() => {
              if (!make.trim() || !model.trim() || !size)
                return setError(
                  t(
                    "Enter the make and model, and choose a size.",
                    "أدخل الشركة والطراز واختر الفئة.",
                  ),
                );
              setStage("details");
            }}
          />
          {link(
            t("Back to the list", "العودة إلى القائمة"),
            () => setManual(false),
            "manual-cancel",
          )}
        </View>
      );
    return (
      <View style={{ gap: 14 }}>
        {heading(t("Choose the brand", "اختر الشركة المصنعة"))}
        {search(t("Search brands", "ابحث عن الشركة"))}
        {popular.length > 0 && (
          <Text
            style={{
              color: c.secondary,
              fontSize: 13,
              fontFamily: fonts.semibold,
              letterSpacing: 0.4,
            }}
          >
            {t("POPULAR IN THE UAE", "الأكثر انتشاراً في الإمارات")}
          </Text>
        )}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {popular.map((m) => tile(m.make))}
        </View>
        {popular.length > 0 && (
          <Text
            style={{
              color: c.secondary,
              fontSize: 13,
              fontFamily: fonts.semibold,
              letterSpacing: 0.4,
            }}
          >
            {t("ALL BRANDS", "جميع الشركات")}
          </Text>
        )}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {rest.map((m) => tile(m.make))}
        </View>
        {link(
          t("My car isn't listed", "سيارتي غير موجودة"),
          () => {
            setManual(true);
            setMake(query);
            setModel("");
            setSize(null);
          },
          "manual-vehicle",
        )}
      </View>
    );
  }

  // Step 2: model.
  if (stage === "model") {
    const models = searchModels(make, query);
    return (
      <View style={{ gap: 14 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          {heading(t("Choose the " + make + " model", "اختر طراز " + make))}
          {link(
            t("Change", "تغيير"),
            () => {
              setQuery("");
              setStage("make");
            },
            "change-make",
          )}
        </View>
        {search(t("Search models", "ابحث عن الطراز"))}
        <View
          style={{
            borderRadius: tokens.radius.card,
            backgroundColor: c.surface,
            overflow: "hidden",
          }}
        >
          {models.map(([name, s], i) => (
            <Pressable
              key={name}
              testID={"model-" + name}
              accessibilityRole="button"
              accessibilityLabel={name + ", " + sizeName(s)}
              onPress={() => {
                setModel(name);
                setSize(s);
                setChangeSize(false);
                setQuery("");
                setStage("details");
              }}
              style={({ pressed }) => ({
                minHeight: 56,
                paddingHorizontal: 16,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: c.hairline,
                backgroundColor: pressed ? c.selected : "transparent",
              })}
            >
              <Text
                style={{
                  flex: 1,
                  color: c.text,
                  fontSize: 16,
                  fontFamily: fonts.semibold,
                }}
              >
                {name}
              </Text>
              <Text
                style={{
                  color: c.secondary,
                  fontSize: 13,
                  fontFamily: fonts.medium,
                }}
              >
                {sizeName(s)}
              </Text>
              <Text style={{ color: c.secondary, fontSize: 18 }}>
                {ar ? "‹" : "›"}
              </Text>
            </Pressable>
          ))}
        </View>
        {link(
          t("My model isn't listed", "طرازي غير موجود"),
          () => {
            setManual(true);
            setModel(query);
            setSize(sizeFor(make, query));
            setQuery("");
            setStage("make");
          },
          "manual-model",
        )}
      </View>
    );
  }

  // Step 3: colour and plate.
  const plate = formatPlate(emirate, code, number);
  const colourName = vehicleColours.find((x) => x.id === colour);
  return (
    <View style={{ gap: 16 }}>
      <View
        style={{
          borderRadius: tokens.radius.card,
          backgroundColor: c.surface,
          padding: 18,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text
              style={{ color: c.text, fontSize: 20, fontFamily: fonts.bold }}
            >
              {make + " " + model}
            </Text>
            <Text
              style={{
                color: c.secondary,
                fontSize: 14,
                fontFamily: fonts.regular,
              }}
            >
              {size ? sizeName(size) : ""}
              {colourName ? " · " + (ar ? colourName.ar : colourName.en) : ""}
            </Text>
          </View>
          {link(
            t("Change", "تغيير"),
            () => setStage(manual ? "make" : "model"),
            "change-model",
          )}
        </View>
        {!manual &&
          link(
            changeSize
              ? t("Keep this size", "الإبقاء على هذه الفئة")
              : t("Wrong size? Change it", "الفئة غير صحيحة؟ غيّرها"),
            () => setChangeSize((v) => !v),
            "toggle-size",
          )}
        {changeSize && sizeTiles}
      </View>

      {heading(t("Colour", "اللون"))}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {vehicleColours.map((x) => {
          const selected = colour === x.id;
          return (
            <Pressable
              key={x.id}
              testID={"colour-" + x.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={ar ? x.ar : x.en}
              onPress={() => setColour(x.id)}
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 2,
                borderColor: selected ? c.accent : "transparent",
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: x.hex,
                  borderWidth: 1,
                  borderColor: c.hairline,
                }}
              />
            </Pressable>
          );
        })}
      </View>

      {heading(t("Number plate", "لوحة الأرقام"))}
      {/* Wraps onto two rows: no sideways scroller inside the page, so a
          slightly diagonal swipe never scrolls the wrong way. */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {emirates.map((e) => {
          const selected = emirate === e.id;
          return (
            <Pressable
              key={e.id}
              testID={"emirate-" + e.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setEmirate(e.id)}
              style={{
                minHeight: 44,
                paddingHorizontal: 16,
                borderRadius: 999,
                justifyContent: "center",
                borderWidth: selected ? 2 : 1,
                borderColor: selected ? c.accent : c.hairline,
                backgroundColor: selected ? c.selected : c.surface,
              }}
            >
              <Text
                style={{
                  color: selected ? c.accent : c.text,
                  fontSize: 15,
                  fontFamily: selected ? fonts.semibold : fonts.medium,
                }}
              >
                {ar ? e.ar : e.en}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ width: 110 }}>
          {textField("plate-code", t("Code", "الرمز"), code, setCode, {
            placeholder: "A",
            autoCapitalize: "characters",
            maxLength: 2,
          })}
        </View>
        {textField("plate", t("Number", "الرقم"), number, setNumber, {
          placeholder: "12345",
          keyboardType: "number-pad",
          maxLength: 5,
        })}
      </View>
      <View
        accessible
        accessibilityLabel={t("Plate preview", "معاينة اللوحة")}
        style={{
          alignSelf: "center",
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          borderWidth: 2,
          borderColor: c.text,
          borderRadius: 8,
          paddingHorizontal: 16,
          paddingVertical: 8,
          backgroundColor: "#FFFFFF",
          direction: "ltr",
        }}
      >
        <Text
          style={{ color: "#18383D", fontSize: 13, fontFamily: fonts.bold }}
        >
          {emirates.find((e) => e.id === emirate)?.en.toUpperCase()}
        </Text>
        <Text
          style={{ color: "#18383D", fontSize: 22, fontFamily: fonts.bold }}
        >
          {code.trim().toUpperCase() || "–"}
        </Text>
        <Text
          style={{
            color: "#18383D",
            fontSize: 22,
            fontFamily: fonts.bold,
            letterSpacing: 2,
          }}
        >
          {number.trim() || "00000"}
        </Text>
      </View>
      {error ? (
        <Text
          accessibilityRole="alert"
          style={{ color: "#8A1F2E", fontSize: 15, fontFamily: fonts.medium }}
        >
          {error}
        </Text>
      ) : null}
      <Button
        testID="save-vehicle"
        label={t("Save vehicle", "حفظ السيارة")}
        loading={busy}
        onPress={() => {
          if (!plate || !size)
            return setError(
              t(
                "Enter the plate number (up to 5 digits) and, if it has one, the code.",
                "أدخل رقم اللوحة (حتى 5 أرقام) والرمز إن وُجد.",
              ),
            );
          save({
            make: make.trim(),
            model: model.trim(),
            size,
            colour,
            plate,
          });
        }}
      />
    </View>
  );
}
