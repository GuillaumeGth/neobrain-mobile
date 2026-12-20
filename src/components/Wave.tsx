// Onde d'un vocal, dessinée (pas calculée sur le son : le serveur ne renvoie pas d'amplitudes).
// Même tirage pour un même vocal (seed = son chemin), barres jouées en couleur.
import { useMemo } from "react";
import { View } from "react-native";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function Wave({ seed, bars = 30, height = 28, color, progress = 0 }: {
  seed: string;
  bars?: number;
  height?: number;
  color: string;
  progress?: number;
}) {
  const heights = useMemo(() => {
    let a = hash(seed);
    return Array.from({ length: bars }, () => {
      a = (Math.imul(a, 1103515245) + 12345) >>> 0;
      const v = (a % 1000) / 1000;
      return Math.max(4, Math.round(height * (0.2 + 0.8 * Math.abs(Math.sin(v * Math.PI)))));
    });
  }, [seed, bars, height]);
  const played = Math.round(progress * bars);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 2, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {heights.map((h, i) => (
        <View key={i} style={{ width: 3, height: h, borderRadius: 2, backgroundColor: i < played ? color : "#3a4266" }} />
      ))}
    </View>
  );
}
