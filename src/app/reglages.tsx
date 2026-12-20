// Réglages (roue dentée du chat) : effacer la conversation gardée sur le téléphone, se déconnecter.
import Feather from "@expo/vector-icons/Feather";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Pill, Screen } from "../components/ui";
import { signOut } from "../lib/auth";
import { clearTurns } from "../lib/chat";
import { C, F } from "../lib/theme";

export default function Reglages() {
  const [cleared, setCleared] = useState(false);
  return (
    <Screen>
      <View style={s.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Retour" style={s.back} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={C.ink} />
        </Pressable>
        <Text style={s.title}>Réglages</Text>
      </View>
      <Text style={s.text}>
        La conversation reste sur ce téléphone entre deux ouvertures. Tes questions ne deviennent jamais des
        souvenirs.
      </Text>
      <Pill
        label={cleared ? "Conversation effacée" : "Effacer la conversation"}
        kind="outline"
        disabled={cleared}
        onPress={() => { clearTurns(); setCleared(true); }}
      />
      <Text style={s.text}>Pour ajouter un souvenir, utilise le widget NeoBrain sur ton écran d'accueil.</Text>
      <View style={{ flex: 1 }} />
      <Pill
        label="Se déconnecter"
        kind="danger"
        onPress={async () => {
          await signOut();
          clearTurns();
          router.replace("/");
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 6, marginLeft: -12 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  title: { color: C.ink, fontFamily: F.title, fontSize: 22 },
  text: { color: C.mute, fontFamily: F.body, fontSize: 15, lineHeight: 22 },
});
