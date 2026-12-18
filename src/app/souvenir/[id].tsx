// Un souvenir ouvert depuis une source du chat : date de contexte et heure de saisie, vocal à
// écouter, photos, texte, personnes, lieux et étiquettes. Lecture seule.
// Les fichiers arrivent par des adresses signées (10 min) renvoyées par get_memory { media: true }.
import Feather from "@expo/vector-icons/Feather";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ErrorLine } from "../../components/ui";
import { NotSignedIn } from "../../lib/auth";
import { frDate, frTime, getMemory, type Media, type Memory } from "../../lib/chat";
import { C } from "../../lib/theme";

function clock(s: number) {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

function longDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const s = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function Souvenir() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [memory, setMemory] = useState<Memory | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    getMemory(id)
      .then(setMemory)
      .catch((e) => {
        if (e instanceof NotSignedIn) router.replace("/");
        else setError((e as Error).message);
      });
  }, [id]);

  const audio = memory?.media?.find((m) => m.kind === "audio") ?? null;
  const images = memory?.media?.filter((m) => m.kind === "image") ?? [];
  const chips = [...(memory?.people ?? []), ...(memory?.places ?? []), ...(memory?.tags ?? [])];
  const sameDay = memory && frDate(memory.occurred_at) === frDate(memory.created_at);

  return (
    <View style={[s.screen, { paddingTop: insets.top + 8 }]}>
      <View style={s.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Retour" style={s.back} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={C.ink} />
        </Pressable>
        <Text style={s.headTitle}>Souvenir</Text>
      </View>

      {!memory ? (
        <View style={s.center}>
          {error ? <ErrorLine message={error} /> : <ActivityIndicator color={C.mute} />}
        </View>
      ) : (
        <ScrollView contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 24 }]}>
          <Text style={s.date}>
            {longDate(memory.occurred_at ?? memory.created_at)}
            {sameDay ? ` · noté à ${frTime(memory.created_at)}` : ` · noté le ${frDate(memory.created_at)}`}
          </Text>

          {audio ? <Voice media={audio} /> : null}

          {images.map((m) => (
            <Image key={m.path} source={{ uri: m.url }} style={s.photo} resizeMode="cover" accessibilityLabel="Photo du souvenir" />
          ))}

          <Text style={s.content} selectable>{memory.content}</Text>

          {chips.length ? (
            <View style={s.chips}>
              {chips.map((c, i) => (
                <View key={`${c}-${i}`} style={s.chip}>
                  <Text style={s.chipText}>{c}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {audio ? <Text style={s.note}>Transcription du vocal par NeoBrain</Text> : null}
        </ScrollView>
      )}
    </View>
  );
}

function Voice({ media }: { media: Media }) {
  const player = useAudioPlayer({ uri: media.url });
  const st = useAudioPlayerStatus(player);
  const total = st.duration || 0;
  const progress = total > 0 ? Math.min(1, st.currentTime / total) : 0;

  function toggle() {
    if (st.playing) return player.pause();
    if (st.didJustFinish || (total > 0 && st.currentTime >= total - 0.2)) player.seekTo(0);
    player.play();
  }

  return (
    <View style={s.voice}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={st.playing ? "Pause" : "Écouter le vocal"}
        style={s.play}
        onPress={toggle}
      >
        <Feather name={st.playing ? "pause" : "play"} size={22} color={C.onVoice} />
      </Pressable>
      <View style={s.track}>
        <View style={[s.trackFill, { width: `${progress * 100}%` }]} />
      </View>
      <Text style={s.time}>{clock(st.playing || st.currentTime > 0 ? st.currentTime : total)}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  head: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 8, paddingBottom: 8 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headTitle: { color: C.ink, fontSize: 17, fontWeight: "600" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  body: { paddingHorizontal: 20, gap: 16 },
  date: { color: C.mute, fontSize: 13 },
  voice: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.panel, borderRadius: 18, padding: 10 },
  play: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.voice, alignItems: "center", justifyContent: "center" },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.panel2, overflow: "hidden" },
  trackFill: { height: 4, backgroundColor: C.voice },
  time: { color: C.mute, fontSize: 13, fontVariant: ["tabular-nums"], minWidth: 40, textAlign: "right" },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: 16, backgroundColor: C.panel },
  content: { color: C.ink, fontSize: 16, lineHeight: 25 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { backgroundColor: C.panel2, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  chipText: { color: C.ink, fontSize: 13 },
  note: { color: C.mute, fontSize: 12 },
});
