import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, F } from "../lib/theme";

type Kind = "voice" | "photo" | "outline" | "danger";

const look: Record<Kind, { bg: string; ink: string; border?: string }> = {
  voice: { bg: C.voice, ink: C.onVoice },
  photo: { bg: C.photo, ink: C.onPhoto },
  outline: { bg: "transparent", ink: C.ink, border: C.line },
  danger: { bg: "transparent", ink: C.danger, border: "rgba(255, 95, 143, 0.6)" },
};

export function Pill(props: {
  label: string;
  onPress: () => void;
  kind?: Kind;
  big?: boolean;
  busy?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  style?: ViewStyle;
}) {
  const k = look[props.kind ?? "voice"];
  const off = props.disabled || props.busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: off, busy: props.busy }}
      disabled={off}
      onPress={props.onPress}
      style={({ pressed }) => [
        s.pill,
        { height: props.big ? 72 : 48, backgroundColor: k.bg, borderColor: k.border ?? k.bg, opacity: off ? 0.5 : pressed ? 0.8 : 1 },
        props.style,
      ]}
    >
      {props.busy ? <ActivityIndicator color={k.ink} /> : props.icon}
      <Text style={[s.label, { color: k.ink, fontSize: props.big ? 20 : 15 }]}>{props.label}</Text>
    </Pressable>
  );
}

export function Screen({ children }: { children: ReactNode }) {
  // Android affiche l'appli bord à bord : on laisse la place aux barres système (heure, navigation).
  const insets = useSafeAreaInsets();
  return <View style={[s.screen, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>{children}</View>;
}

export function ErrorLine({ message }: { message: string | null }) {
  if (!message) return null;
  return <Text style={s.error} accessibilityLiveRegion="polite">{message}</Text>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 24, gap: 20 },
  pill: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, borderRadius: 999, borderWidth: 1.5, paddingHorizontal: 20 },
  label: { fontFamily: F.semi },
  error: { color: C.danger, fontFamily: F.body, fontSize: 15, textAlign: "center" },
});
