// Toast discret (maquette « Envoi des photos », 20 déc. 2026) : une petite pastille sans bouton,
// qui s'efface seule après 3 s. Seulement pour ce qui mérite d'être su : réseau lent, pas de
// réseau, souvenir ajouté. Rien quand tout se passe normalement.
import Feather from "@expo/vector-icons/Feather";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { C } from "../lib/theme";

export type ToastKind = "info" | "ok" | "offline";
type Shown = { text: string; kind: ToastKind; id: number };

const ICON: Record<ToastKind, { name: "info" | "check" | "wifi-off"; color: string }> = {
  info: { name: "info", color: C.voice },
  ok: { name: "check", color: C.ok },
  offline: { name: "wifi-off", color: C.photo },
};

export function useToast(ms = 3000) {
  const [shown, setShown] = useState<Shown | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((text: string, kind: ToastKind = "info") => {
    if (timer.current) clearTimeout(timer.current);
    setShown({ text, kind, id: Date.now() });
    timer.current = setTimeout(() => setShown(null), ms);
  }, [ms]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return { shown, show };
}

/** À placer en dernier dans l'écran ; `bottom` ou `top` le positionne. */
export function Toast({ shown, bottom, top }: { shown: Shown | null; bottom?: number; top?: number }) {
  if (!shown) return null;
  const icon = ICON[shown.kind];
  return (
    <View pointerEvents="none" style={[s.wrap, bottom !== undefined ? { bottom } : { top: top ?? 0 }]}>
      <View style={s.pill} accessibilityLiveRegion="polite" accessibilityRole="alert">
        <Feather name={icon.name} size={16} color={icon.color} />
        <Text style={s.text} numberOfLines={2}>{shown.text}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, alignItems: "center", zIndex: 20 },
  pill: {
    maxWidth: 320,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: "rgba(28, 32, 56, 0.94)",
    borderWidth: 1,
    borderColor: "rgba(190, 210, 255, 0.14)",
  },
  text: { color: C.ink, fontSize: 13, flexShrink: 1 },
});
