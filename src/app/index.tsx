// Accueil : le chat avec le brain (lecture). L'ajout de souvenirs passe par le widget.
// Pas connecté : l'écran de connexion. Maquette : rangée « Chat » de la maquette validée.
import Feather from "@expo/vector-icons/Feather";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { setSignedIn as setWidgetSignedIn } from "../../modules/neobrain-widget";
import { ErrorLine, Pill, Screen } from "../components/ui";
import { isSignedIn, NotSignedIn, signIn } from "../lib/auth";
import { askBrain, frDate, loadTurns, saveTurns, type AskCitation, type Turn } from "../lib/chat";
import { C } from "../lib/theme";

const SUGGESTIONS = [
  "Qu'est-ce que j'ai fait la semaine dernière ?",
  "Que s'est-il passé hier ?",
  "De quoi ai-je parlé ce mois-ci ?",
];

export default function Home() {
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

  return <Chat onSignedOut={() => setSigned(false)} />;
}

function Chat({ onSignedOut }: { onSignedOut: () => void }) {
  const insets = useSafeAreaInsets();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [asking, setAsking] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  // Retour de l'écran photo (ouvert par l'appareil photo du widget) : petite confirmation.
  const { sent } = useLocalSearchParams<{ sent?: string }>();
  const [done, setDone] = useState(sent === "photo");
  useEffect(() => {
    setDone(sent === "photo");
    if (sent !== "photo") return;
    const t = setTimeout(() => setDone(false), 4000);
    return () => clearTimeout(t);
  }, [sent]);

  // Relue à chaque retour sur l'écran (les réglages peuvent l'avoir effacée).
  useFocusEffect(useCallback(() => {
    loadTurns().then((saved) => setTurns((cur) => (cur.some((t) => !t.result && !t.error) ? cur : saved)));
  }, []));

  async function ask(question: string) {
    const q = question.trim();
    if (!q || asking) return;
    const before = turns;
    const turn: Turn = { id: String(Date.now()), question: q };
    setTurns([...before, turn]);
    setDraft("");
    setAsking(true);
    try {
      const result = await askBrain(q, before);
      const next = [...before, { ...turn, result }];
      setTurns(next);
      saveTurns(next);
    } catch (e) {
      if (e instanceof NotSignedIn) return onSignedOut();
      setTurns([...before, { ...turn, error: (e as Error).message }]);
    } finally {
      setAsking(false);
    }
  }

  const empty = turns.length === 0;

  return (
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View style={[s.flex, { paddingTop: insets.top + 8, backgroundColor: C.bg }]}>
        <View style={s.head}>
          <Text style={s.headTitle}>NeoBrain</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Réglages"
            hitSlop={8}
            style={s.gear}
            onPress={() => router.push("/reglages")}
          >
            <Feather name="settings" size={22} color={C.mute} />
          </Pressable>
        </View>

        {done ? (
          <View style={s.done} accessibilityLiveRegion="polite">
            <Feather name="check" size={18} color={C.ok} />
            <Text style={s.doneText}>Photo envoyée à NeoBrain</Text>
          </View>
        ) : null}

        <ScrollView
          ref={scroll}
          style={s.flex}
          contentContainerStyle={[s.list, empty && s.listEmpty]}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        >
          {empty ? (
            <View style={s.welcome}>
              <Text style={s.welcomeTitle}>Qu'est-ce que tu veux retrouver ?</Text>
              {SUGGESTIONS.map((q) => (
                <Pressable key={q} accessibilityRole="button" style={s.suggestion} onPress={() => ask(q)}>
                  <Text style={s.suggestionText}>{q}</Text>
                </Pressable>
              ))}
              <Text style={s.hint}>Pour ajouter un souvenir, utilise le widget.</Text>
            </View>
          ) : (
            turns.map((t) => <TurnView key={t.id} turn={t} onRetry={() => ask(t.question)} />)
          )}
        </ScrollView>

        <View style={[s.bar, { marginBottom: insets.bottom + 12 }]}>
          <TextInput
            style={s.input}
            value={draft}
            onChangeText={setDraft}
            placeholder="Demande à ton cerveau…"
            placeholderTextColor={C.mute}
            multiline
            maxLength={2000}
            accessibilityLabel="Question"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Demander"
            accessibilityState={{ disabled: !draft.trim() || asking }}
            disabled={!draft.trim() || asking}
            onPress={() => ask(draft)}
            style={[s.send, (!draft.trim() || asking) && { opacity: 0.4 }]}
          >
            <Feather name="arrow-up" size={22} color={C.onVoice} />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function TurnView({ turn, onRetry }: { turn: Turn; onRetry: () => void }) {
  return (
    <View style={s.turn}>
      <View style={s.question}>
        <Text style={s.questionText}>{turn.question}</Text>
      </View>
      {turn.result ? (
        <>
          <Text style={s.answer} selectable>{turn.result.answer}</Text>
          <Sources citations={turn.result.citations} />
        </>
      ) : turn.error ? (
        <View style={s.failed}>
          <Text style={s.failedText}>{turn.error}</Text>
          <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={8}>
            <Text style={s.retry}>Réessayer</Text>
          </Pressable>
        </View>
      ) : (
        <View style={s.searching} accessibilityLiveRegion="polite">
          <ActivityIndicator color={C.mute} size="small" />
          <Text style={s.searchingText}>Je cherche dans tes souvenirs…</Text>
        </View>
      )}
    </View>
  );
}

function Sources({ citations }: { citations: AskCitation[] }) {
  const [open, setOpen] = useState(false);
  if (citations.length === 0) return null;
  const label = citations.length === 1 ? "1 source" : `${citations.length} sources`;
  return (
    <View style={s.sources}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={s.sourcesToggle}
        hitSlop={8}
      >
        <Text style={s.sourcesLabel}>{label}</Text>
        <Feather name={open ? "chevron-up" : "chevron-down"} size={16} color={C.mute} />
      </Pressable>
      {open
        ? citations.map((c) => (
          <Pressable
            key={`${c.n}-${c.memory_id}`}
            accessibilityRole="button"
            style={s.source}
            onPress={() => router.push({ pathname: "/souvenir/[id]", params: { id: c.memory_id } })}
          >
            <View style={s.flex}>
              <Text style={s.sourceDate}>{frDate(c.occurred_at ?? c.created_at)}</Text>
              <Text style={s.sourceText} numberOfLines={2}>{c.excerpt}</Text>
            </View>
            <Feather name="chevron-right" size={18} color={C.mute} />
          </Pressable>
        ))
        : null}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: "center", gap: 16 },
  title: { color: C.ink, fontSize: 34, fontWeight: "700" },
  text: { color: C.mute, fontSize: 15, lineHeight: 22 },
  head: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingBottom: 8 },
  headTitle: { color: C.ink, fontSize: 17, fontWeight: "600", flex: 1 },
  gear: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  done: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 20, marginBottom: 8, backgroundColor: "#10162e", borderRadius: 14, padding: 12 },
  doneText: { color: C.ink, fontSize: 15, flex: 1 },
  list: { paddingHorizontal: 20, paddingVertical: 8, gap: 20 },
  listEmpty: { flexGrow: 1, justifyContent: "center" },
  welcome: { gap: 10 },
  welcomeTitle: { color: C.ink, fontSize: 22, fontWeight: "600", marginBottom: 8 },
  suggestion: { backgroundColor: C.panel, borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingVertical: 12, paddingHorizontal: 14 },
  suggestionText: { color: C.ink, fontSize: 15, lineHeight: 21 },
  hint: { color: C.mute, fontSize: 13, marginTop: 10 },
  turn: { gap: 12 },
  question: { alignSelf: "flex-end", maxWidth: "80%", backgroundColor: "#1a2250", borderRadius: 18, borderBottomRightRadius: 4, paddingVertical: 10, paddingHorizontal: 14 },
  questionText: { color: C.ink, fontSize: 15, lineHeight: 21 },
  answer: { color: C.ink, fontSize: 16, lineHeight: 25 },
  searching: { flexDirection: "row", alignItems: "center", gap: 10 },
  searchingText: { color: C.mute, fontSize: 15 },
  failed: { gap: 6 },
  failedText: { color: C.danger, fontSize: 15 },
  retry: { color: C.voice, fontSize: 15, fontWeight: "600" },
  sources: { gap: 8 },
  sourcesToggle: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", minHeight: 32 },
  sourcesLabel: { color: C.mute, fontSize: 13 },
  source: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.panel, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 },
  sourceDate: { color: C.mute, fontSize: 12, marginBottom: 2 },
  sourceText: { color: "#c9d2ea", fontSize: 14, lineHeight: 20 },
  bar: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginHorizontal: 12, marginTop: 8, minHeight: 52, borderRadius: 26, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, padding: 4, paddingLeft: 18 },
  input: { flex: 1, color: C.ink, fontSize: 16, maxHeight: 120, paddingVertical: 12 },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.voice, alignItems: "center", justifyContent: "center" },
});
