// Texte : saisie libre (le micro du clavier sert à dicter), puis Envoyer.
import Feather from "@expo/vector-icons/Feather";
import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ErrorLine, Pill } from "../components/ui";
import { NotSignedIn } from "../lib/auth";
import { sendText } from "../lib/send";
import { C } from "../lib/theme";

export default function Texte() {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setSending(true);
    setError(null);
    try {
      await sendText(text);
      router.replace({ pathname: "/", params: { sent: "texte" } });
    } catch (e) {
      if (e instanceof NotSignedIn) router.replace("/");
      setError(`${(e as Error).message}. Réessaie.`);
    } finally {
      setSending(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={[s.screen, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 12 }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={s.head}>
        <Text style={s.title}>Nouveau souvenir</Text>
        <Pressable accessibilityRole="button" style={s.cancel} onPress={() => router.replace("/")}>
          <Text style={s.mute}>Annuler</Text>
        </Pressable>
      </View>
      <TextInput
        autoFocus
        multiline
        value={text}
        onChangeText={setText}
        placeholder="Ce qui s'est passé, avec qui, où…"
        placeholderTextColor={C.mute}
        accessibilityLabel="Texte du souvenir"
        style={s.input}
        maxLength={100000}
        textAlignVertical="top"
      />
      <ErrorLine message={error} />
      <View style={s.row}>
        <Pressable accessibilityRole="button" accessibilityLabel="Passer en vocal" style={s.round} onPress={() => router.replace("/vocal")}>
          <Feather name="mic" size={20} color={C.voice} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Passer en photo" style={[s.round, { borderColor: "rgba(255, 197, 143, 0.5)" }]} onPress={() => router.replace("/photo")}>
          <Feather name="camera" size={20} color={C.photo} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pill label="Envoyer" busy={sending} disabled={!text.trim()} onPress={send} />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 20, gap: 14 },
  head: { flexDirection: "row", alignItems: "center" },
  title: { color: C.ink, fontSize: 17, fontWeight: "600", flex: 1 },
  cancel: { paddingVertical: 12, paddingHorizontal: 4 },
  mute: { color: C.mute, fontSize: 15 },
  input: { flex: 1, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.panel, color: C.ink, padding: 16, fontSize: 16, lineHeight: 24 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  round: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: C.line, alignItems: "center", justifyContent: "center" },
});
