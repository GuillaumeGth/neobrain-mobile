// Un souvenir ouvert depuis une source du chat (maquette « constellation », 6) : la photo en grand
// en haut (on fait défiler s'il y en a plusieurs), la date en titre, le vocal avec son onde, le
// texte, puis lieux, personnes et étiquettes en couleur. Lecture seule.
// Les fichiers arrivent par des adresses signées (10 min) renvoyées par get_memory { media: true }.
import Feather from "@expo/vector-icons/Feather";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ErrorLine } from "../../components/ui";
import { Wave } from "../../components/Wave";
import { NotSignedIn } from "../../lib/auth";
import { frDate, frTime, getMemory, type Media, type Memory } from "../../lib/chat";
import { C, F } from "../../lib/theme";
import { openPhotos } from "../../lib/viewer";

function clock(s: number) {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

function longDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const s = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", ...(sameYear ? {} : { year: "numeric" }), timeZone: "Europe/Paris" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const HERO = 340;

export default function Souvenir() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [memory, setMemory] = useState<Memory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);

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
  const sameDay = memory && frDate(memory.occurred_at) === frDate(memory.created_at);
  const hero = images.length > 0;

  const back = (
    <View style={[s.top, { paddingTop: insets.top + 4 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Retour" style={[s.back, hero && s.backOnPhoto]} onPress={() => router.back()}>
        <Feather name="arrow-left" size={22} color={C.ink} />
      </Pressable>
      <View style={{ flex: 1 }} />
      {images.length > 1 ? <View style={s.counter}><Text style={s.counterText}>{page + 1} / {images.length}</Text></View> : null}
    </View>
  );

  if (!memory) {
    return (
      <View style={s.screen}>
        {back}
        <View style={s.center}>{error ? <ErrorLine message={error} /> : <ActivityIndicator color={C.mute} />}</View>
      </View>
    );
  }

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
        {hero ? (
          <View style={{ height: HERO }}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
            >
              {images.map((m, i) => (
                <Pressable
                  key={m.path}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={`Photo ${i + 1} du souvenir, en grand`}
                  onPress={() => {
                    openPhotos(images.map((p) => ({ url: p.url, memory_id: memory.id, date: longDate(memory.occurred_at ?? memory.created_at), caption: memory.content })), i);
                    router.push("/photos");
                  }}
                >
                  <Image source={{ uri: m.url }} style={{ width, height: HERO }} resizeMode="cover" />
                </Pressable>
              ))}
            </ScrollView>
            <View pointerEvents="none" style={s.scrim} />
          </View>
        ) : (
          <View style={{ height: insets.top + 64 }} />
        )}

        <View style={[s.body, hero && { marginTop: -64 }]}>
          <View>
            <Text style={s.date}>{longDate(memory.occurred_at ?? memory.created_at)}</Text>
            <Text style={s.noted}>
              {sameDay ? `Noté à ${frTime(memory.created_at)}` : `Noté le ${frDate(memory.created_at)}`}
            </Text>
          </View>

          {audio ? <Voice media={audio} /> : null}

          <Text style={s.content} selectable>{memory.content}</Text>

          <Chips memory={memory} />

          {audio ? <Text style={s.note}>Transcription du vocal par NeoBrain</Text> : null}
        </View>
      </ScrollView>
      <View style={s.topLayer} pointerEvents="box-none">{back}</View>
    </View>
  );
}

function Chips({ memory }: { memory: Memory }) {
  const places = memory.places ?? [];
  const people = memory.people ?? [];
  const tags = memory.tags ?? [];
  if (!places.length && !people.length && !tags.length) return null;
  return (
    <View style={s.chips}>
      {places.map((p, i) => (
        <View key={`p${i}`} style={[s.chip, { backgroundColor: "#10241f" }]}>
          <Feather name="map-pin" size={14} color={C.green} />
          <Text style={s.chipText}>{p}</Text>
        </View>
      ))}
      {people.map((p, i) => (
        <View key={`h${i}`} style={[s.chip, s.personChip]}>
          <View style={s.avatar}><Text style={s.avatarText}>{p.trim().charAt(0).toUpperCase()}</Text></View>
          <Text style={s.chipText}>{p}</Text>
        </View>
      ))}
      {tags.map((t, i) => (
        <View key={`t${i}`} style={[s.chip, { backgroundColor: "#1d1838" }]}>
          <Feather name="tag" size={14} color={C.text} />
          <Text style={s.chipText}>{t}</Text>
        </View>
      ))}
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
        <Feather name={st.playing ? "pause" : "play"} size={20} color={C.onVoice} />
      </Pressable>
      <View style={s.waveBox}>
        <Wave seed={media.path} bars={34} height={30} color={C.voice} progress={progress} />
      </View>
      <Text style={s.time}>{clock(st.playing || st.currentTime > 0 ? st.currentTime : total)}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  top: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12 },
  topLayer: { position: "absolute", top: 0, left: 0, right: 0 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  backOnPhoto: { backgroundColor: "rgba(3, 4, 11, 0.45)" },
  counter: { height: 28, borderRadius: 14, backgroundColor: "rgba(3, 4, 11, 0.55)", justifyContent: "center", paddingHorizontal: 10 },
  counterText: { color: C.ink, fontFamily: F.medium, fontSize: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  scrim: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    backgroundImage: "linear-gradient(180deg, rgba(3, 4, 11, 0.55) 0%, rgba(3, 4, 11, 0) 28%, rgba(3, 4, 11, 0.35) 55%, #03040b 100%)",
  },
  body: { paddingHorizontal: 20, gap: 16 },
  date: { color: C.ink, fontFamily: F.title, fontSize: 28, lineHeight: 33, letterSpacing: -0.3 },
  noted: { color: C.mute, fontFamily: F.body, fontSize: 13, marginTop: 4 },
  voice: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.panel, borderRadius: 20, borderWidth: 1, borderColor: "rgba(191, 230, 255, 0.16)", paddingVertical: 10, paddingLeft: 10, paddingRight: 14 },
  play: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.voice, alignItems: "center", justifyContent: "center" },
  waveBox: { flex: 1, overflow: "hidden" },
  time: { color: C.mute, fontFamily: F.body, fontSize: 13, fontVariant: ["tabular-nums"], minWidth: 36, textAlign: "right" },
  content: { color: C.ink, fontFamily: F.body, fontSize: 16, lineHeight: 26 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { height: 32, borderRadius: 16, flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 9, paddingRight: 12 },
  personChip: { backgroundColor: "#2a1f14", paddingLeft: 4 },
  avatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.photo, alignItems: "center", justifyContent: "center" },
  avatarText: { color: C.onPhoto, fontFamily: F.semi, fontSize: 11 },
  chipText: { color: C.ink, fontFamily: F.body, fontSize: 13 },
  note: { color: C.mute, fontFamily: F.body, fontSize: 12 },
});
