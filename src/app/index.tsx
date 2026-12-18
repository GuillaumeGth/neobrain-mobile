// Accueil : connexion, puis la même barre que le widget (Texte, Photo, Vocal).
import Feather from "@expo/vector-icons/Feather";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ErrorLine, Pill, Screen } from "../components/ui";
import { setSignedIn as setWidgetSignedIn } from "../../modules/neobrain-widget";
import { isSignedIn, signIn, signOut } from "../lib/auth";
import { C } from "../lib/theme";

const SENT: Record<string, string> = {
  vocal: "Vocal envoyé, transcription en cours",
  photo: "Photo envoyée à NeoBrain",
  texte: "Souvenir enregistré",
};

export default function Home() {
  const { sent } = useLocalSearchParams<{ sent?: string }>();
  const [signed, setSigned] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    isSignedIn().then((v) => {
      setSigned(v);
      setWidgetSignedIn(v); // le widget suit l'état de connexion
    });
  }, []));

  async function connect() {
    setBusy(true);
    setError(null);
    try {
      if (await signIn()) setSigned(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (signed === null) return <Screen>{null}</Screen>;

  if (!signed) {
    return (
      <Screen>
        <View style={s.center}>
          <Text style={s.title}>NeoBrain</Text>
          <Text style={s.text}>
            Connecte l'appli à ton second cerveau. La page de NeoBrain s'ouvre dans le navigateur : connecte-toi
            si besoin, puis autorise « NeoBrain mobile ».
          </Text>
        </View>
        <ErrorLine message={error} />
        <Pill label="Se connecter" big busy={busy} onPress={connect} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={s.title}>NeoBrain</Text>
      {sent && SENT[sent] ? (
        <View style={s.done} accessibilityLiveRegion="polite">
          <Feather name="check" size={20} color={C.ok} />
          <Text style={s.doneText}>{SENT[sent]}</Text>
        </View>
      ) : null}
      <View style={s.bar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Écrire un souvenir" style={s.field} onPress={() => router.push("/texte")}>
          <Text style={s.placeholder}>Un souvenir…</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Photo" style={s.icon} onPress={() => router.push("/photo")}>
          <Feather name="camera" size={22} color={C.photo} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Vocal" style={[s.icon, s.mic]} onPress={() => router.push("/vocal")}>
          <Feather name="mic" size={24} color={C.onVoice} />
        </Pressable>
      </View>
      <Text style={s.text}>
        Ajoute le widget NeoBrain à ton écran d'accueil (appui long sur l'accueil, puis Widgets) pour saisir un
        souvenir sans ouvrir l'appli.
      </Text>
      <View style={{ flex: 1 }} />
      <Pill label="Se déconnecter" kind="outline" onPress={async () => { await signOut(); setSigned(false); }} />
    </Screen>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", gap: 16 },
  title: { color: C.ink, fontSize: 34, fontWeight: "700" },
  text: { color: C.mute, fontSize: 15, lineHeight: 22 },
  bar: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: C.panel, borderRadius: 32, borderWidth: 1, borderColor: C.line, padding: 6, paddingLeft: 18 },
  field: { flex: 1, minHeight: 48, justifyContent: "center" },
  placeholder: { color: C.mute, fontSize: 16 },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  mic: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.voice },
  done: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#10162e", borderRadius: 16, padding: 14 },
  doneText: { color: C.ink, fontSize: 15, flex: 1 },
});
