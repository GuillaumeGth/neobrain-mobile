// Barre de question du chat (refonte « constellation ») : liseré dégradé bleu → lavande → orange,
// halo léger, flèche ronde bleue quand on peut envoyer.
import Feather from "@expo/vector-icons/Feather";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { C, F } from "../lib/theme";

export function AskBar(props: { value: string; onChange: (v: string) => void; onSend: () => void; busy: boolean; bottom: number }) {
  const off = !props.value.trim() || props.busy;
  return (
    <View style={[s.border, { marginBottom: props.bottom }]}>
      <View style={s.bar}>
        <TextInput
          style={s.input}
          value={props.value}
          onChangeText={props.onChange}
          placeholder="Demande à ton cerveau…"
          placeholderTextColor={C.dim}
          multiline
          maxLength={2000}
          accessibilityLabel="Question"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Demander"
          accessibilityState={{ disabled: off }}
          disabled={off}
          onPress={props.onSend}
          style={[s.send, off && s.sendOff]}
        >
          <Feather name="arrow-up" size={22} color={off ? "#8b93ad" : C.onVoice} />
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  border: {
    marginHorizontal: 12,
    marginTop: 6,
    borderRadius: 29,
    padding: 1,
    backgroundImage: "linear-gradient(90deg, rgba(191, 230, 255, 0.55), rgba(185, 140, 255, 0.45), rgba(255, 197, 143, 0.45))",
    boxShadow: "0 0 24px rgba(120, 140, 255, 0.18)",
  },
  bar: { flexDirection: "row", alignItems: "flex-end", gap: 8, minHeight: 56, borderRadius: 28, backgroundColor: C.panel, padding: 5, paddingLeft: 20 },
  input: { flex: 1, color: C.ink, fontSize: 16, fontFamily: F.body, maxHeight: 120, paddingVertical: 12 },
  send: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.voice, alignItems: "center", justifyContent: "center" },
  sendOff: { backgroundColor: "#2a3050" },
});
