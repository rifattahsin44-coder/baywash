import React, { createContext, useContext, type ReactNode } from "react";
import {
  PanResponder,
  ActivityIndicator,
  Modal as NativeModal,
  Pressable,
  Text,
  TextInput,
  View,
  ScrollView,
  type TextInputProps,
} from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { palettes } from "./palette";
// Outfit everywhere: one clean geometric sans that matches the wordmark.
export const fonts = {
  regular: "Outfit",
  medium: "OutfitMedium",
  semibold: "OutfitSemiBold",
  bold: "OutfitBold",
} as const;
export const tokens = {
  space: [0, 4, 8, 12, 16, 20, 24, 32, 48],
  radius: { control: 16, card: 20, sheet: 28, pill: 999 },
  type: { body: 17, title: 32, display: 38, label: 14, caption: 13 },
  control: { height: 56, compact: 48 },
  motion: { fast: 160, normal: 240, slow: 380 },
  shadow: {
    elevation: 2,
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
} as const;
export const Theme = createContext<keyof typeof palettes>("light");
export function usePalette() {
  return palettes[useContext(Theme)];
}
export function Label({
  children,
  heading = false,
}: {
  children: ReactNode;
  heading?: boolean;
}) {
  const p = usePalette();
  return (
    <Text
      accessibilityRole={heading ? "header" : undefined}
      style={{
        color: p.text,
        fontFamily: heading ? fonts.bold : fonts.regular,
        fontSize: heading ? 24 : 17,
        letterSpacing: heading ? -0.3 : 0,
      }}
    >
      {children}
    </Text>
  );
}
export function Card({ children }: { children: ReactNode }) {
  const p = usePalette();
  return (
    <View
      style={{
        padding: 16,
        gap: 12,
        borderRadius: tokens.radius.card,
        backgroundColor: p.surface,
      }}
    >
      {children}
    </View>
  );
}
type Action = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
};
export function Button({
  label,
  onPress,
  disabled,
  loading,
  testID,
  variant = "primary",
}: Action & {
  loading?: boolean;
  variant?: "primary" | "secondary" | "ghost" | "destructive" | "inverse";
}) {
  const p = usePalette();
  const background = {
    primary: p.accent,
    destructive: "#A02939",
    secondary: p.surface,
    ghost: "transparent",
    inverse: "#FFFFFF",
  }[variant];
  const ink =
    variant === "primary"
      ? p.onAccent
      : variant === "destructive"
        ? "#FFFFFF"
        : variant === "inverse"
          ? "#005F60"
          : p.accent;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        disabled: !!disabled || !!loading,
        busy: !!loading,
      }}
      // Only a truly disabled button gives up focus. Disabling it while it
      // shows a spinner made Android move focus to the top of the screen,
      // which scrolled long forms back up.
      disabled={disabled}
      onPress={loading ? undefined : onPress}
      android_ripple={{ color: "#FFFFFF33", borderless: false }}
      style={({ pressed }) => ({
        minHeight: tokens.control.height,
        paddingHorizontal: 20,
        borderRadius: tokens.radius.control,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        backgroundColor: background,
        opacity: disabled ? 0.45 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      {loading ? (
        <ActivityIndicator color={ink} />
      ) : (
        <Text style={{ color: ink, fontFamily: fonts.semibold, fontSize: 17 }}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}
export function TextField({
  label,
  ...props
}: TextInputProps & { label: string }) {
  const p = usePalette();
  return (
    <View style={{ gap: 4 }}>
      <Label>{label}</Label>
      <TextInput
        {...props}
        accessibilityLabel={label}
        style={{
          color: p.text,
          borderColor: p.border,
          borderWidth: 1,
          minHeight: tokens.control.height,
          borderRadius: tokens.radius.control,
          paddingHorizontal: 16,
          fontSize: 18,
          fontFamily: fonts.regular,
          backgroundColor: p.background,
        }}
      />
    </View>
  );
}
export function OTPInput(props: {
  label: string;
  value: string;
  onChangeText: (s: string) => void;
}) {
  return (
    <TextField
      {...props}
      maxLength={6}
      autoComplete="one-time-code"
      keyboardType="number-pad"
      onChangeText={(s) => props.onChangeText(s.replace(/[^0-9٠-٩]/g, ""))}
    />
  );
}
export function Chip({
  label,
  selected,
  onPress,
}: Action & { selected: boolean }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        paddingHorizontal: 16,
        minHeight: tokens.control.compact,
        justifyContent: "center",
        borderRadius: tokens.radius.control,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? p.accent : p.border,
        backgroundColor: selected ? p.selected : p.surface,
      }}
    >
      <Label>
        {selected ? "✓ " : ""}
        {label}
      </Label>
    </Pressable>
  );
}
type Choices = {
  labels: string[];
  index: number;
  onSelect: (i: number) => void;
};
export function SegmentedControl({ labels, index, onSelect }: Choices) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
      {labels.map((label, i) => (
        <Chip
          key={label}
          label={label}
          selected={i === index}
          onPress={() => onSelect(i)}
        />
      ))}
    </View>
  );
}
export function TabBar(props: Choices) {
  return <SegmentedControl {...props} />;
}
export function SlotPicker(props: Choices) {
  return <SegmentedControl {...props} />;
}
export function CalendarPicker({
  dates,
  locale,
  index,
  onSelect,
}: Omit<Choices, "labels"> & { dates: Date[]; locale: string }) {
  return (
    <SegmentedControl
      labels={dates.map((day) =>
        new Intl.DateTimeFormat(locale, {
          weekday: "short",
          month: "short",
          day: "numeric",
        }).format(day),
      )}
      index={index}
      onSelect={onSelect}
    />
  );
}
export function Modal({
  visible,
  children,
  close,
  sheet = false,
}: {
  visible: boolean;
  children: ReactNode;
  close: Action;
  sheet?: boolean;
}) {
  const dismissGesture = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) =>
      sheet && g.dy > 12 && Math.abs(g.dx) < g.dy,
    onPanResponderRelease: (_, g) => {
      if (g.dy > 48) close.onPress();
    },
  });
  return (
    <NativeModal visible={visible} transparent onRequestClose={close.onPress}>
      <View
        accessibilityViewIsModal
        style={{
          flex: 1,
          backgroundColor: "#0008",
          justifyContent: sheet ? "flex-end" : "center",
          paddingHorizontal: sheet ? 0 : 20,
          paddingBottom: sheet ? 24 : 0,
        }}
      >
        <ScrollView style={{ flexGrow: 0 }}>
          <Card>
            {sheet && (
              <View
                {...dismissGesture.panHandlers}
                style={{
                  height: 48,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <View
                  style={{
                    height: 4,
                    width: 48,
                    borderRadius: 2,
                    backgroundColor: "#758C8E",
                  }}
                />
              </View>
            )}
            {children}
            <Button {...close} />
          </Card>
        </ScrollView>
      </View>
    </NativeModal>
  );
}
export function BottomSheet(props: React.ComponentProps<typeof Modal>) {
  return <Modal {...props} sheet />;
}
export function Badge({ label }: { label: string }) {
  const p = usePalette();
  return (
    <View
      style={{
        alignSelf: "flex-start",
        borderRadius: 12,
        padding: 8,
        backgroundColor: p.selected,
      }}
    >
      <Label>{label}</Label>
    </View>
  );
}
export function Avatar({ name }: { name: string }) {
  return (
    <View accessible accessibilityLabel={name}>
      <Badge
        label={name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => Array.from(w)[0])
          .join("")}
      />
    </View>
  );
}
export function MapPin({ label }: { label: string }) {
  return <Badge label={"⌖ " + label} />;
}
export function Toast({ message }: { message: string }) {
  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      entering={FadeIn.duration(160).reduceMotion(ReduceMotion.System)}
    >
      <Badge label={message} />
    </Animated.View>
  );
}
export function Skeleton({ label }: { label: string }) {
  const p = usePalette();
  return (
    <View
      accessible
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={{ height: 20, borderRadius: 8, backgroundColor: p.border }}
    />
  );
}
export function ListItem(props: Action) {
  return <Button {...props} variant="secondary" />;
}
export function EmptyState({
  message,
  action,
}: {
  message: string;
  action: Action;
}) {
  return (
    <Card>
      <Label>{message}</Label>
      <Button {...action} />
    </Card>
  );
}
export function ErrorState(props: React.ComponentProps<typeof EmptyState>) {
  return (
    <View accessibilityRole="alert">
      <EmptyState {...props} />
    </View>
  );
}
export function Rating({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (i: number) => void;
  label: (i: number) => string;
}) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Pressable
          key={i}
          accessibilityRole="radio"
          accessibilityLabel={label(i)}
          accessibilityState={{ checked: value === i }}
          onPress={() => onChange(i)}
          style={{
            minWidth: 48,
            minHeight: 48,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Text style={{ fontSize: 26, color: p.accent }}>
            {i <= value ? "★" : "☆"}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  label: string;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Button
        label="−"
        disabled={value <= min}
        onPress={() => onChange(value - 1)}
      />
      <Label>
        {label} {value}
      </Label>
      <Button
        label="+"
        disabled={value >= max}
        onPress={() => onChange(value + 1)}
      />
    </View>
  );
}
export function Timeline({
  labels,
  index,
}: {
  labels: string[];
  index: number;
}) {
  return (
    <View style={{ gap: 8 }}>
      {labels.map((s, i) => (
        <Label key={s}>
          {i < index ? "✓" : i === index ? "●" : "○"} {s}
        </Label>
      ))}
    </View>
  );
}
export function Header({
  title,
  compact,
}: {
  title: string;
  compact: boolean;
}) {
  const p = usePalette();
  return (
    <Text
      accessibilityRole="header"
      style={{
        fontFamily: fonts.bold,
        letterSpacing: -0.5,
        fontSize: compact ? 22 : 32,
        color: p.text,
      }}
    >
      {title}
    </Text>
  );
}
