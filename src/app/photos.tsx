// Photo en grand (maquette « constellation », 5) : ouverte en touchant une photo d'une réponse.
// On fait défiler les photos de la réponse ; la carte du bas mène au souvenir.
import Feather from "@expo/vector-icons/Feather";
import { router } from "expo-router";
import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, F } from "../lib/theme";
import { viewerPhotos } from "../lib/viewer";

export default function Photos() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { photos, start } = viewerPhotos();
  const [index, setIndex] = useState(start);
  const current = photos[index];

  return (
    <View style={[s.screen, { paddingTop: insets.top + 4, paddingBottom: insets.bottom + 18 }]}>
      <View style={s.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer" style={s.iconBtn} onPress={() => router.back()}>
          <Feather name="x" size={24} color={C.ink} />
        </Pressable>
        <Text style={s.count}>{photos.length ? `${index + 1} / ${photos.length}` : ""}</Text>
        <View style={s.iconBtn} />
      </View>

      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: start * width, y: 0 }}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={s.flex}
      >
        {photos.map((p, i) => (
          <View key={`${p.url}-${i}`} style={{ width, justifyContent: "center" }}>
            <Image source={{ uri: p.url }} style={{ width, height: "100%" }} resizeMode="contain" accessibilityLabel={`Photo ${i + 1}`} />
          </View>
        ))}
      </ScrollView>

      {photos.length > 1 ? (
        <View style={s.dots}>
          {photos.map((_, i) => <View key={i} style={[s.dot, i === index && s.dotOn]} />)}
        </View>
      ) : null}

      {current ? (
        <Pressable
          accessibilityRole="button"
          style={s.card}
          onPress={() => router.push({ pathname: "/souvenir/[id]", params: { id: current.memory_id } })}
        >
          <View style={s.flex}>
            <Text style={s.meta}>{current.date}</Text>
            <Text style={s.caption} numberOfLines={2}>{current.caption}</Text>
          </View>
          <Text style={s.link}>Le souvenir</Text>
          <Feather name="chevron-right" size={14} color={C.voice} />
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: "#000" },
  head: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12 },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  count: { flex: 1, textAlign: "center", color: C.ink, fontFamily: F.medium, fontSize: 14 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, paddingVertical: 14 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#4a5070" },
  dotOn: { width: 18, backgroundColor: C.ink },
  card: { marginHorizontal: 12, borderRadius: 20, backgroundColor: "rgba(22, 26, 48, 0.92)", paddingVertical: 14, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 6 },
  meta: { color: C.mute, fontFamily: F.body, fontSize: 12, marginBottom: 3 },
  caption: { color: C.ink, fontFamily: F.body, fontSize: 14, lineHeight: 20 },
  link: { color: C.voice, fontFamily: F.medium, fontSize: 13, marginLeft: 6 },
});
