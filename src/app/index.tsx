// Accueil : le chat avec le brain (lecture). L'ajout de souvenirs passe par le widget.
// Pas connecté : l'écran de connexion. Maquette : rangée « Refonte de l'appli : constellation »
// (20 déc. 2026) — connexion, accueil avec « Il y a un an », recherche, réponse avec les photos.
import Feather from "@expo/vector-icons/Feather";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { setSignedIn as setWidgetSignedIn } from "../../modules/neobrain-widget";
import { AskBar } from "../components/AskBar";
import { Constellation, DotsLogo } from "../components/Constellation";
import { Toast, useToast } from "../components/Toast";
import { ErrorLine, Pill } from "../components/ui";
import { Wave } from "../components/Wave";
import { isSignedIn, NotSignedIn, signIn } from "../lib/auth";
import {
  askBrain,
  getMemory,
  loadTurns,
  MEDIA_TTL_MS,
  memoryKind,
  oneYearAgo,
  saveTurns,
  type AskCitation,
  type Media,
  type Memory,
  type Turn,
} from "../lib/chat";
import { C, F, kindColor } from "../lib/theme";
import { openPhotos, type ViewerPhoto } from "../lib/viewer";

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

  if (signed === null) return <View style={s.screen} />;
  if (!signed) return <SignIn busy={busy} error={error} onConnect={connect} />;
  return <Chat onSignedOut={() => setSigned(false)} />;
}

// --- Connexion ----------------------------------------------------------------------------------

function SignIn({ busy, error, onConnect }: { busy: boolean; error: string | null; onConnect: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <View style={[s.screen, { paddingBottom: insets.bottom + 24 }]}>
      <View style={{ position: "absolute", top: insets.top + 8 }}>
        <Constellation width={width} height={520} count={46} seed={7} />
      </View>
      <View style={s.flex} />
      <View style={s.signIn}>
        <View style={s.row}>
          <DotsLogo size={40} />
          <Text style={s.brand}>NeoBrain</Text>
        </View>
        <Text style={s.pitch}>Ton second cerveau,{"\n"}dans ta poche.</Text>
        <Text style={s.text}>Pose une question, NeoBrain fouille tes vocaux, tes photos et tes notes, et te répond.</Text>
        <ErrorLine message={error} />
        <Pill label="Se connecter" big busy={busy} onPress={onConnect} style={{ marginTop: 12, height: 58 }} />
        <Text style={s.small}>La page de NeoBrain s’ouvre dans le navigateur.</Text>
      </View>
    </View>
  );
}

// --- Chat ---------------------------------------------------------------------------------------

function Chat({ onSignedOut }: { onSignedOut: () => void }) {
  const insets = useSafeAreaInsets();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [asking, setAsking] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  // Retour de l'écran photo (ouvert par l'appareil photo du widget) : petite confirmation.
  // Toast « Souvenir ajouté avec n photos » (maquette « Envoi des photos »), 3 s, sans bouton.
  const { sent, n } = useLocalSearchParams<{ sent?: string; n?: string }>();
  const toast = useToast();
  const { show } = toast;
  useEffect(() => {
    if (sent !== "photo") return;
    const count = Number(n) || 1;
    show(`Souvenir ajouté avec ${count} photo${count > 1 ? "s" : ""}`, "ok");
  }, [sent, n, show]);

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
      const next = [...before, { ...turn, result, at: Date.now() }];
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
      <View style={[s.screen, { paddingTop: insets.top + 4 }]}>
        <View style={s.head}>
          <DotsLogo size={24} />
          <Text style={s.headTitle}>NeoBrain</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Réglages"
            hitSlop={8}
            style={s.iconBtn}
            onPress={() => router.push("/reglages")}
          >
            <Feather name="settings" size={22} color={C.mute} />
          </Pressable>
        </View>

        <ScrollView
          ref={scroll}
          style={s.flex}
          contentContainerStyle={empty ? s.welcomeList : s.list}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => { if (!empty) scroll.current?.scrollToEnd({ animated: true }); }}
        >
          {empty ? (
            <Welcome onAsk={ask} />
          ) : (
            turns.map((t) => <TurnView key={t.id} turn={t} onRetry={() => ask(t.question)} />)
          )}
        </ScrollView>

        <AskBar value={draft} onChange={setDraft} onSend={() => ask(draft)} busy={asking} bottom={insets.bottom + 14} />
        <Toast shown={toast.shown} top={insets.top + 56} />
      </View>
    </KeyboardAvoidingView>
  );
}

// --- Accueil (conversation vide) ----------------------------------------------------------------

function greeting(now = new Date()): { hello: string; when: string } {
  const h = Number(now.toLocaleTimeString("fr-FR", { hour: "2-digit", hour12: false, timeZone: "Europe/Paris" }).slice(0, 2));
  if (h >= 18 || h < 5) return { hello: "Bonsoir", when: "ce soir" };
  if (h >= 12) return { hello: "Bon après-midi", when: "aujourd’hui" };
  return { hello: "Bonjour", when: "aujourd’hui" };
}

function monthName(now = new Date()): string {
  return now.toLocaleDateString("fr-FR", { month: "long", timeZone: "Europe/Paris" });
}

function Welcome({ onAsk }: { onAsk: (q: string) => void }) {
  const { width } = useWindowDimensions();
  const { hello, when } = greeting();
  const month = monthName();
  const ideas: { icon: "zap" | "camera" | "mic" | "sunrise"; color: string; label: string; question: string }[] = [
    { icon: "zap", color: C.voice, label: "Ma semaine", question: "Qu'est-ce que j'ai fait cette semaine ?" },
    { icon: "camera", color: C.photo, label: `Mes photos de ${month}`, question: `Montre-moi mes photos de ${month}` },
    { icon: "mic", color: C.voice, label: "Mes derniers vocaux", question: "De quoi ai-je parlé dans mes derniers vocaux ?" },
    { icon: "sunrise", color: C.text, label: "Hier", question: "Que s'est-il passé hier ?" },
  ];
  return (
    <View>
      <View style={s.welcomeSky}>
        <Constellation width={width} height={250} count={34} seed={3} />
      </View>
      <View style={s.welcomeTitle}>
        <Text style={s.hello}>{hello}</Text>
        <Text style={s.big}>Qu’est-ce qu’on{"\n"}retrouve {when} ?</Text>
      </View>
      <View style={s.welcomeBody}>
        <OneYearCard />
        <Text style={s.label}>Essaie</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.ideas} style={s.ideasScroll}>
          {ideas.map((i) => (
            <Pressable key={i.label} accessibilityRole="button" style={s.idea} onPress={() => onAsk(i.question)}>
              <Feather name={i.icon} size={16} color={i.color} />
              <Text style={s.ideaText}>{i.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

// Gardée quelques minutes : les adresses des photos expirent au bout de 10 min.
let yearCache: { at: number; value: { memory: Memory; photos: Media[] } | null } | null = null;

function OneYearCard() {
  const [found, setFound] = useState(yearCache && Date.now() - yearCache.at < MEDIA_TTL_MS ? yearCache.value : null);
  useEffect(() => {
    if (yearCache && Date.now() - yearCache.at < MEDIA_TTL_MS) return;
    let live = true;
    oneYearAgo()
      .then((v) => {
        yearCache = { at: Date.now(), value: v };
        if (live) setFound(v);
      })
      .catch(() => {}); // carte facultative : rien en cas d'erreur
    return () => { live = false; };
  }, []);
  if (!found) return null;
  const { memory, photos } = found;
  const place = memory.places?.[0];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Il y a un an : ${memory.content.slice(0, 80)}`}
      style={s.yearCard}
      onPress={() => router.push({ pathname: "/souvenir/[id]", params: { id: memory.id } })}
    >
      {photos.length ? (
        <View style={s.yearPhoto}>
          <Image source={{ uri: photos[0].url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <View style={[s.badge, { left: 12 }]}>
            <Feather name="clock" size={12} color={C.yellow} />
            <Text style={[s.badgeText, { color: C.yellow }]}>Il y a un an</Text>
          </View>
          {photos.length > 1 ? <View style={[s.badge, { right: 12 }]}><Text style={s.badgeText}>1 / {photos.length}</Text></View> : null}
        </View>
      ) : null}
      <View style={s.yearBody}>
        {photos.length ? null : (
          <View style={s.row}>
            <Feather name="clock" size={12} color={C.yellow} />
            <Text style={[s.badgeText, { color: C.yellow }]}>Il y a un an</Text>
          </View>
        )}
        <Text style={s.meta}>{longDay(memory.occurred_at ?? memory.created_at)}{place ? ` · ${place}` : ""}</Text>
        <Text style={s.yearText} numberOfLines={2}>{memory.content}</Text>
      </View>
    </Pressable>
  );
}

// --- Un échange ---------------------------------------------------------------------------------

function TurnView({ turn, onRetry }: { turn: Turn; onRetry: () => void }) {
  return (
    <View style={s.turn}>
      <View style={s.question}>
        <Text style={s.questionText}>{turn.question}</Text>
      </View>
      {turn.result ? (
        <Answer turn={turn} />
      ) : turn.error ? (
        <View style={[s.failed, s.pad]}>
          <Text style={s.failedText}>{turn.error}</Text>
          <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={8}>
            <Text style={s.retry}>Réessayer</Text>
          </Pressable>
        </View>
      ) : (
        <Searching />
      )}
    </View>
  );
}

function Searching() {
  const { width } = useWindowDimensions();
  return (
    <View style={[s.searching, { marginHorizontal: 20 }]} accessibilityLiveRegion="polite">
      <Constellation width={width - 42} height={200} count={30} seed={11} hot={[4, 9, 17, 22]} />
      <Text style={s.searchingText}>Je parcours tes souvenirs…</Text>
    </View>
  );
}

/**
 * Les adresses des médias expirent au bout de 10 min : pour une réponse plus ancienne (relue au
 * démarrage), on redemande les souvenirs qui avaient des médias, et seulement ceux-là.
 */
function useFreshCitations(turn: Turn): AskCitation[] {
  const citations = turn.result?.citations ?? [];
  const stale = !turn.at || Date.now() - turn.at > MEDIA_TTL_MS;
  const [fresh, setFresh] = useState<AskCitation[] | null>(null);
  useEffect(() => {
    if (!stale || !citations.some((c) => c.media?.length)) return;
    let live = true;
    Promise.all(citations.map(async (c) => {
      if (!c.media?.length) return c;
      try {
        const m = await getMemory(c.memory_id);
        return { ...c, media: m.media ?? [] };
      } catch {
        return { ...c, media: [] };
      }
    })).then((list) => { if (live) setFresh(list); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn.id]);
  if (!stale) return citations;
  return fresh ?? citations.map((c) => ({ ...c, media: [] }));
}

function Answer({ turn }: { turn: Turn }) {
  const result = turn.result!;
  const citations = useFreshCitations(turn);
  const photos: ViewerPhoto[] = citations.flatMap((c) =>
    (c.media ?? []).filter((m) => m.kind === "image").map((m) => ({
      url: m.url,
      memory_id: c.memory_id,
      date: shortDay(c.occurred_at ?? c.created_at),
      caption: c.excerpt,
    }))
  );
  const names = (result.fiches ?? []).map((f) => f.name).filter(Boolean);
  return (
    <View style={s.answerBox}>
      <PhotoMosaic photos={photos} />
      <Text style={[s.answer, s.pad]} selectable>
        <Highlighted text={result.answer} names={names} />
      </Text>
      <Sources citations={citations} />
    </View>
  );
}

/** Les noms des proches cités (fiches) ressortent dans la réponse. */
function Highlighted({ text, names }: { text: string; names: string[] }) {
  const parts = useMemo(() => {
    if (names.length === 0) return [text];
    const esc = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).sort((a, b) => b.length - a.length);
    return text.split(new RegExp(`(${esc.join("|")})`, "g"));
  }, [text, names]);
  return (
    <>
      {parts.map((p, i) => (names.includes(p) ? <Text key={i} style={s.person}>{` ${p} `}</Text> : p))}
    </>
  );
}

function PhotoMosaic({ photos }: { photos: ViewerPhoto[] }) {
  const { width } = useWindowDimensions();
  if (photos.length === 0) return null;
  const W = width - 40;
  const open = (i: number) => {
    openPhotos(photos, i);
    router.push("/photos");
  };
  const tile = (i: number, w: number, h: number, more = 0) => (
    <Pressable
      key={i}
      accessibilityRole="imagebutton"
      accessibilityLabel={`Photo ${i + 1} sur ${photos.length}`}
      onPress={() => open(i)}
      style={[s.tile, { width: w, height: h }]}
    >
      <Image source={{ uri: photos[i].url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      {more > 0 ? <View style={s.more}><Text style={s.badgeText}>+{more}</Text></View> : null}
    </Pressable>
  );
  if (photos.length === 1) return <View style={s.pad}>{tile(0, W, W * 0.75)}</View>;
  if (photos.length === 2) return <View style={[s.pad, s.mosaic]}>{tile(0, (W - 8) / 2, 170)}{tile(1, (W - 8) / 2, 170)}</View>;
  const big = Math.round(W * 0.62);
  return (
    <View style={[s.pad, s.mosaic]}>
      {tile(0, big, 170)}
      <View style={{ gap: 8 }}>
        {tile(1, W - big - 8, 81)}
        {tile(2, W - big - 8, 81, photos.length - 3)}
      </View>
    </View>
  );
}

function Sources({ citations }: { citations: AskCitation[] }) {
  if (citations.length === 0) return null;
  return (
    <View style={{ gap: 10 }}>
      <Text style={[s.label, s.pad]}>{citations.length === 1 ? "1 souvenir" : `${citations.length} souvenirs`}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.cards}>
        {citations.map((c) => <SourceCard key={`${c.n}-${c.memory_id}`} c={c} />)}
      </ScrollView>
    </View>
  );
}

function SourceCard({ c }: { c: AskCitation }) {
  const kind = memoryKind(c.source, c.media);
  const color = kindColor(kind);
  const images = (c.media ?? []).filter((m) => m.kind === "image");
  const audio = (c.media ?? []).find((m) => m.kind === "audio");
  const icon = kind === "voice" ? "mic" : kind === "photo" ? "camera" : "align-left";
  const extra = images.length > 1 ? ` · ${images.length} photos` : "";
  return (
    <Pressable
      accessibilityRole="button"
      style={s.card}
      onPress={() => router.push({ pathname: "/souvenir/[id]", params: { id: c.memory_id } })}
    >
      {images.length ? (
        <Image source={{ uri: images[0].url }} style={s.cardTop} resizeMode="cover" accessibilityLabel="Photo du souvenir" />
      ) : audio ? (
        <MiniVoice url={audio.url} seed={audio.path} />
      ) : (
        <View style={[s.cardTop, s.quote]}>
          <Text style={s.quoteText} numberOfLines={4}>« {c.excerpt} »</Text>
        </View>
      )}
      <View style={s.cardBody}>
        <View style={s.row}>
          <Feather name={icon} size={12} color={color} />
          <Text style={s.cardMeta}>{shortDay(c.occurred_at ?? c.created_at)}{extra}</Text>
        </View>
        <Text style={s.cardText} numberOfLines={3}>{c.excerpt}</Text>
      </View>
    </Pressable>
  );
}

function MiniVoice({ url, seed }: { url: string; seed: string }) {
  const player = useAudioPlayer({ uri: url });
  const st = useAudioPlayerStatus(player);
  const total = st.duration || 0;
  function toggle() {
    if (st.playing) return player.pause();
    if (st.didJustFinish || (total > 0 && st.currentTime >= total - 0.2)) player.seekTo(0);
    player.play();
  }
  return (
    <View style={[s.cardTop, s.voiceTop]}>
      <Pressable accessibilityRole="button" accessibilityLabel={st.playing ? "Pause" : "Écouter le vocal"} onPress={toggle} style={s.miniPlay} hitSlop={6}>
        <Feather name={st.playing ? "pause" : "play"} size={15} color={C.onVoice} />
      </Pressable>
      <Wave seed={seed} bars={18} height={24} color={C.voice} progress={total > 0 ? st.currentTime / total : 0} />
    </View>
  );
}

// --- Dates --------------------------------------------------------------------------------------

function shortDay(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }), timeZone: "Europe/Paris" });
}

function longDay(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Paris" });
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: C.bg },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  pad: { paddingHorizontal: 20 },
  // Connexion
  signIn: { paddingHorizontal: 28, gap: 16 },
  brand: { color: C.ink, fontFamily: F.titleBold, fontSize: 34, letterSpacing: -0.5, marginLeft: 6 },
  pitch: { color: C.ink, fontFamily: F.title, fontSize: 26, lineHeight: 31 },
  text: { color: C.mute, fontFamily: F.body, fontSize: 15, lineHeight: 22 },
  small: { color: C.dim, fontFamily: F.body, fontSize: 12, textAlign: "center" },
  // En-tête
  head: { flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 20, paddingRight: 12, paddingBottom: 6, zIndex: 2 },
  headTitle: { color: C.ink, fontFamily: F.title, fontSize: 18, flex: 1 },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  // Accueil
  welcomeList: { flexGrow: 1, paddingBottom: 8 },
  welcomeSky: { position: "absolute", top: -6, left: 0 },
  welcomeTitle: { paddingTop: 104, paddingHorizontal: 24, gap: 6 },
  hello: { color: C.mute, fontFamily: F.body, fontSize: 15 },
  big: { color: C.ink, fontFamily: F.title, fontSize: 30, lineHeight: 35, letterSpacing: -0.3 },
  welcomeBody: { paddingTop: 22, paddingHorizontal: 20, gap: 12 },
  label: { color: C.mute, fontFamily: F.body, fontSize: 13, paddingTop: 4 },
  ideasScroll: { marginHorizontal: -20 },
  ideas: { gap: 8, paddingHorizontal: 20 },
  idea: { height: 40, borderRadius: 20, borderWidth: 1, borderColor: C.hair, backgroundColor: C.panel, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 12, paddingRight: 14 },
  ideaText: { color: C.ink, fontFamily: F.medium, fontSize: 14 },
  yearCard: { borderRadius: 22, overflow: "hidden", backgroundColor: C.panel, borderWidth: 1, borderColor: C.hair },
  yearPhoto: { height: 128, backgroundColor: C.panel2 },
  yearBody: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14, gap: 3 },
  yearText: { color: C.ink, fontFamily: F.body, fontSize: 15, lineHeight: 21 },
  meta: { color: C.mute, fontFamily: F.body, fontSize: 12 },
  badge: { position: "absolute", top: 12, height: 26, borderRadius: 13, backgroundColor: "rgba(3, 4, 11, 0.62)", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10 },
  badgeText: { color: C.ink, fontFamily: F.semi, fontSize: 12 },
  // Échanges
  list: { paddingTop: 8, paddingBottom: 12, gap: 22 },
  turn: { gap: 14 },
  question: { alignSelf: "flex-end", maxWidth: "80%", marginRight: 20, backgroundColor: C.bubble, borderRadius: 20, borderBottomRightRadius: 6, paddingVertical: 11, paddingHorizontal: 15 },
  questionText: { color: C.ink, fontFamily: F.body, fontSize: 15, lineHeight: 21 },
  searching: { borderRadius: 24, backgroundColor: C.panel, borderWidth: 1, borderColor: C.hair, overflow: "hidden", paddingBottom: 16 },
  searchingText: { color: C.ink, fontFamily: F.medium, fontSize: 15, paddingHorizontal: 16 },
  failed: { gap: 6 },
  failedText: { color: C.danger, fontFamily: F.body, fontSize: 15 },
  retry: { color: C.voice, fontFamily: F.semi, fontSize: 15 },
  answerBox: { gap: 14 },
  answer: { color: C.ink, fontFamily: F.body, fontSize: 16, lineHeight: 26 },
  person: { color: C.photo, fontFamily: F.semi, backgroundColor: "#2a1f14" },
  mosaic: { flexDirection: "row", gap: 8 },
  tile: { borderRadius: 16, overflow: "hidden", backgroundColor: C.panel2 },
  more: { position: "absolute", right: 8, bottom: 8, height: 22, borderRadius: 11, backgroundColor: "rgba(3, 4, 11, 0.65)", justifyContent: "center", paddingHorizontal: 8 },
  cards: { gap: 10, paddingHorizontal: 20 },
  card: { width: 168, borderRadius: 18, overflow: "hidden", backgroundColor: C.panel, borderWidth: 1, borderColor: C.hair },
  cardTop: { height: 84, width: "100%", backgroundColor: C.panel2 },
  voiceTop: { backgroundColor: "#0f1836", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 12 },
  miniPlay: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.voice, alignItems: "center", justifyContent: "center" },
  quote: { backgroundColor: "#171433", padding: 12 },
  quoteText: { color: "#cfc4f2", fontFamily: F.body, fontSize: 12, lineHeight: 17 },
  cardBody: { paddingHorizontal: 11, paddingTop: 9, paddingBottom: 11, gap: 3 },
  cardMeta: { color: C.mute, fontFamily: F.body, fontSize: 11 },
  cardText: { color: "#d6ddf2", fontFamily: F.body, fontSize: 13, lineHeight: 18 },
});
