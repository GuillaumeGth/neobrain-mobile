// Fond étoilé façon graphe du site (refonte « constellation ») : points de couleur reliés à leurs
// voisins, quelques-uns scintillent. `hot` allume des points reliés en pointillé (recherche en
// cours). Tirage déterministe (seed) : le dessin ne bouge pas d'une ouverture à l'autre.
// Animations coupées si le téléphone demande de réduire les animations.
import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { C } from "../lib/theme";

const COLORS = [C.voice, C.text, C.pink, C.green, C.yellow, C.photo, C.voice, C.text];

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Pt = { x: number; y: number; r: number; c: string };

export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

function Segment({ a, b, color, opacity, dashed }: { a: Pt; b: Pt; color: string; opacity: number; dashed?: boolean }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  return (
    <View
      style={{
        position: "absolute",
        left: (a.x + b.x) / 2 - len / 2,
        top: (a.y + b.y) / 2 - 0.5,
        width: len,
        height: 0,
        borderTopWidth: dashed ? 1.4 : 1,
        borderStyle: dashed ? "dashed" : "solid",
        borderColor: color,
        opacity,
        transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
      }}
    />
  );
}

export function Constellation(props: {
  width: number;
  height: number;
  count?: number;
  seed?: number;
  hot?: number[];
  glow?: boolean;
}) {
  const { width, height, count = 34, seed = 3, hot = [], glow = true } = props;
  const reduce = useReduceMotion();
  const tw = useRef(new Animated.Value(0)).current;

  const { pts, links } = useMemo(() => {
    const r = rng(seed);
    const pts: Pt[] = Array.from({ length: count }, () => ({
      x: 14 + r() * (width - 28),
      y: 14 + r() * (height - 28),
      r: 1.2 + r() * 2,
      c: COLORS[Math.floor(r() * COLORS.length)],
    }));
    const links: [number, number][] = [];
    pts.forEach((p, i) => {
      const near = pts
        .map((q, j) => ({ j, d: (q.x - p.x) ** 2 + (q.y - p.y) ** 2 }))
        .sort((u, v) => u.d - v.d)
        .slice(1, 3);
      for (const { j } of near) if (j > i) links.push([i, j]);
    });
    return { pts, links };
  }, [width, height, count, seed]);

  useEffect(() => {
    if (reduce) {
      tw.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(tw, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(tw, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, tw]);

  const up = tw.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] });
  const down = tw.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] });
  const ring = tw.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.5] });
  const hotPts = hot.filter((i) => i < pts.length);

  return (
    <View pointerEvents="none" style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {glow ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundImage: "radial-gradient(ellipse at center, rgba(58, 74, 168, 0.35) 0%, rgba(58, 74, 168, 0) 70%)" },
          ]}
        />
      ) : null}
      {links.map(([i, j]) => <Segment key={`${i}-${j}`} a={pts[i]} b={pts[j]} color="#7f8cff" opacity={0.16} />)}
      {hotPts.slice(1).map((j, k) => <Segment key={`h${k}`} a={pts[hotPts[k]]} b={pts[j]} color={C.voice} opacity={0.7} dashed />)}
      {pts.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            left: p.x - p.r,
            top: p.y - p.r,
            width: p.r * 2,
            height: p.r * 2,
            borderRadius: p.r,
            backgroundColor: p.c,
            opacity: i % 3 === 0 ? up : i % 3 === 1 ? down : 1,
          }}
        />
      ))}
      {hotPts.map((i) => {
        const p = pts[i];
        return (
          <View key={`hot${i}`} style={{ position: "absolute", left: p.x - 11, top: p.y - 11, width: 22, height: 22, alignItems: "center", justifyContent: "center" }}>
            <Animated.View style={{ position: "absolute", width: 22, height: 22, borderRadius: 11, backgroundColor: p.c, opacity: 0.18, transform: [{ scale: ring }] }} />
            <View style={{ width: 9, height: 9, borderRadius: 4.5, backgroundColor: p.c }} />
          </View>
        );
      })}
    </View>
  );
}

/** Le logo en points (le même que l'en-tête de la maquette). */
export function DotsLogo({ size = 24 }: { size?: number }) {
  const k = size / 20;
  const dot = (x: number, y: number, r: number, c: string) => (
    <View key={`${x}-${y}`} style={{ position: "absolute", left: (x - r) * k, top: (y - r) * k, width: 2 * r * k, height: 2 * r * k, borderRadius: r * k, backgroundColor: c }} />
  );
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {dot(10, 10, 4, C.voice)}
      {dot(3.5, 4, 2, C.pink)}
      {dot(16.5, 4, 2, C.text)}
      {dot(16, 16, 2, C.green)}
      {dot(4, 15.5, 1.8, C.yellow)}
    </View>
  );
}
