// Vocal : l'enregistrement démarre dès l'ouverture (tap sur le micro du widget).
// Arrêter ouvre la relecture : écouter, Recommencer, Effacer ou Envoyer. Rien ne part sans Envoyer.
import Feather from "@expo/vector-icons/Feather";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { File } from "expo-file-system";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ErrorLine, Pill, Screen } from "../components/ui";
import { NotSignedIn } from "../lib/auth";
import { sendVoice } from "../lib/send";
import { C } from "../lib/theme";

const OPTIONS = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000 };

function clock(s: number) {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

function forget(uri: string | null) {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // fichier déjà parti : rien à faire
  }
}

export default function Vocal() {
  const recorder = useAudioRecorder(OPTIONS);
  const rec = useAudioRecorderState(recorder, 250);
  const [phase, setPhase] = useState<"start" | "rec" | "review">("start");
  const [uri, setUri] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  const player = useAudioPlayer(uri);
  const play = useAudioPlayerStatus(player);

  async function start() {
    setError(null);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setError("Autorise le micro pour enregistrer un vocal");
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, allowsBackgroundRecording: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    setPhase("rec");
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    start().catch((e) => setError((e as Error).message));
  }, []);

  async function stop() {
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    setUri(recorder.uri);
    setPhase("review");
  }

  async function cancel() {
    if (rec.isRecording) await recorder.stop();
    forget(recorder.uri);
    router.replace("/");
  }

  function erase() {
    player.pause();
    forget(uri);
    router.replace("/");
  }

  async function again() {
    player.pause();
    forget(uri);
    setUri(null);
    await start();
  }

  async function send() {
    if (!uri) return;
    player.pause();
    setSending(true);
    setError(null);
    try {
      await sendVoice(uri);
      forget(uri);
      router.replace({ pathname: "/", params: { sent: "vocal" } });
    } catch (e) {
      if (e instanceof NotSignedIn) router.replace("/");
      // le vocal reste sur le téléphone : on peut renvoyer
      setError(`${(e as Error).message}. Ton vocal est gardé, réessaie.`);
    } finally {
      setSending(false);
    }
  }

  if (phase === "review") {
    const total = play.duration || rec.durationMillis / 1000;
    return (
      <Screen>
        <View style={s.head}>
          <Text style={s.title}>Ton vocal</Text>
          <Text style={s.mute}>pas encore envoyé</Text>
        </View>
        <View style={s.grow}>
          <View style={s.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={play.playing ? "Pause" : "Écouter"}
              style={s.play}
              onPress={() => {
                if (play.playing) player.pause();
                else {
                  if (play.didJustFinish || play.currentTime >= total - 0.2) player.seekTo(0);
                  player.play();
                }
              }}
            >
              <Feather name={play.playing ? "pause" : "play"} size={24} color={C.onVoice} />
            </Pressable>
            <View style={{ flex: 1, gap: 8 }}>
              <View style={s.track}>
                <View style={[s.fill, { width: `${total ? Math.min(100, (play.currentTime / total) * 100) : 0}%` }]} />
              </View>
              <View style={s.times}>
                <Text style={s.mute}>{clock(play.currentTime)}</Text>
                <Text style={s.mute}>{clock(total)}</Text>
              </View>
            </View>
          </View>
          <Pill label="Recommencer" kind="outline" icon={<Feather name="rotate-ccw" size={20} color={C.ink} />} onPress={again} disabled={sending} />
          <Text style={[s.mute, s.center]}>Rien ne part sans Envoyer.</Text>
        </View>
        <ErrorLine message={error} />
        <Pill label="Envoyer à NeoBrain" big busy={sending} icon={sending ? null : <Feather name="send" size={22} color={C.onVoice} />} onPress={send} />
        <Pill label="Effacer" kind="danger" icon={<Feather name="trash-2" size={20} color={C.danger} />} onPress={erase} disabled={sending} />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={s.head}>
        <View style={[s.dot, { opacity: rec.isRecording ? 1 : 0.3 }]} />
        <Text style={[s.ink, { flex: 1 }]}>{rec.isRecording ? "Enregistrement" : phase === "rec" ? "En pause" : "Préparation"}</Text>
      </View>
      <View style={[s.grow, { alignItems: "center" }]}>
        <Text style={s.timer} accessibilityRole="timer">{clock(rec.durationMillis / 1000)}</Text>
        <Text style={[s.mute, s.center]}>Parle librement.{"\n"}Tu réécoutes avant d'envoyer.</Text>
      </View>
      <ErrorLine message={error} />
      <Pill label="Arrêter" big icon={<View style={s.square} />} onPress={stop} disabled={phase !== "rec"} />
      <View style={s.row}>
        <Pill
          label={rec.isRecording ? "Pause" : "Reprendre"}
          kind="outline"
          style={{ flex: 1 }}
          disabled={phase !== "rec"}
          onPress={() => (rec.isRecording ? recorder.pause() : recorder.record())}
        />
        <Pill label="Annuler" kind="danger" style={{ flex: 1 }} onPress={cancel} />
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { color: C.ink, fontSize: 17, fontWeight: "600", flex: 1 },
  ink: { color: C.ink, fontSize: 15 },
  mute: { color: C.mute, fontSize: 13 },
  center: { textAlign: "center", lineHeight: 20 },
  grow: { flex: 1, justifyContent: "center", gap: 20 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#ff5f8f" },
  timer: { color: C.ink, fontSize: 64, fontWeight: "300", fontVariant: ["tabular-nums"] },
  square: { width: 18, height: 18, borderRadius: 4, backgroundColor: C.onVoice },
  row: { flexDirection: "row", gap: 12 },
  card: { flexDirection: "row", alignItems: "center", gap: 16, padding: 20, borderRadius: 24, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line },
  play: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.voice, alignItems: "center", justifyContent: "center" },
  track: { height: 6, borderRadius: 3, backgroundColor: "#3a4560", overflow: "hidden" },
  fill: { height: 6, backgroundColor: C.voice },
  times: { flexDirection: "row", justifyContent: "space-between" },
});
