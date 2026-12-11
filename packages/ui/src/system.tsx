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
export const tokens = {
  space: [0, 4, 8, 12, 16, 20, 24, 32, 48],
  radius: { control: 12, card: 20 },
  type: { body: 17, title: 32, label: 14 },
  motion: { fast: 160, normal: 240 },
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
        fontFamily: heading ? "Bricolage" : "Figtree",
        fontSize: heading ? 24 : 17,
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
        borderRadius: 20,
        backgroundColor: p.surface,
      }}
    >
      {children}
    </View>
  );
}
type Action = { label: string; onPress: () => void; disabled?: boolean };
export function Button({
  label,
  onPress,
  disabled,
  loading,
  variant = "primary",
}: Action & {
  loading?: boolean;
  variant?: "primary" | "secondary" | "ghost" | "destructive";
}) {
  const p = usePalette();
  const filled = variant === "primary" || variant === "destructive";
  const ink = filled ? "#fff" : p.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        disabled: !!disabled || !!loading,
        busy: !!loading,
      }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        padding: 12,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor:
          variant === "primary"
            ? "#086c65"
            : variant === "destructive"
              ? "#a02939"
              : variant === "secondary"
                ? p.selected
                : "transparent",
        opacity: disabled || pressed ? 0.65 : 1,
      })}
    >
      {loading ? (
        <ActivityIndicator color={ink} />
      ) : (
        <Text style={{ color: ink, fontFamily: "Figtree", fontSize: 17 }}>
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
          minHeight: 48,
          borderRadius: 12,
          padding: 12,
          fontSize: 18,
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
        padding: 12,
        minHeight: 48,
        justifyContent: "center",
        borderRadius: 12,
        borderWidth: 1,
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
                    backgroundColor: "#82918f",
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
        fontFamily: "Bricolage",
        fontSize: compact ? 22 : 32,
        color: p.text,
      }}
    >
      {title}
    </Text>
  );
}
