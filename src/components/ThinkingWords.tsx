// Pendant que le chat réfléchit (maquette « Pendant que le chat réfléchit », 21 déc. 2026) : le
// logo à points qui pulse et un mot farfelu qui change toutes les 3 s, en JetBrains Mono. Le mot
// arrive en glissant et sa couleur s'éclaire puis s'éteint (le reflet du site ne se fait pas en
// natif sans masque). Tout est coupé si le téléphone demande de réduire les animations. Les
// lecteurs d'écran n'entendent que `label`, une fois, et pas chaque mot.
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { C, F } from "../lib/theme";
import { nextWord, THINK_MS } from "../lib/thinkingWords";
import { DotsLogo, useReduceMotion } from "./Constellation";

export function ThinkingWords({ label }: { label: string }) {
  const reduce = useReduceMotion();
  const [word, setWord] = useState(() => nextWord(null));
  const enter = useRef(new Animated.Value(1)).current;
  const shine = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const t = setInterval(() => setWord((w) => nextWord(w)), THINK_MS);
    return () => clearInterval(t);
  }, []);

  // Arrivée de chaque mot.
  useEffect(() => {
    if (reduce) return enter.setValue(1);
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [word, reduce, enter]);

  // Logo qui pulse et mot qui s'éclaire en boucle.
  useEffect(() => {
    if (reduce) {
      pulse.setValue(0.5);
      shine.setValue(0);
      return;
    }
    const loops = [
      Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.linear, useNativeDriver: true })),
      Animated.loop(Animated.timing(shine, { toValue: 1, duration: 2200, easing: Easing.linear, useNativeDriver: false })),
    ];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [reduce, pulse, shine]);

  const scale = pulse.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.82, 1.08, 0.82] });
  const color = shine.interpolate({ inputRange: [0, 0.5, 1], outputRange: [C.mute, "#ffffff", C.mute] });
  const rise = enter.interpolate({ inputRange: [0, 1], outputRange: [9, 0] });

  return (
    <View style={s.row} accessible accessibilityRole="text" accessibilityLabel={label}>
      <Animated.View style={{ transform: [{ scale }] }} importantForAccessibility="no-hide-descendants">
        <DotsLogo size={18} />
      </Animated.View>
      <Animated.View style={{ flex: 1, opacity: enter, transform: [{ translateY: rise }] }} importantForAccessibility="no-hide-descendants">
        <Animated.Text style={[s.word, { color }]} numberOfLines={1}>
          {word}…
        </Animated.Text>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, minHeight: 24 },
  word: { fontFamily: F.mono, fontSize: 16, lineHeight: 24 },
});
