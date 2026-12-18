// Vocal de l'appli : même parcours que le vocal du widget (voir la maquette « tous les états du
// vocal ») : enregistrement (point rouge, chrono, onde, Arrêter), puis relecture (Écouter,
// Recommencer, Effacer). Rien ne part d'ici : l'envoi est fait par l'écran, sur un tap sur Envoyer,
// avec sendVoice (src/lib/send.ts), comme la tâche d'envoi du widget.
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
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { C } from "../lib/theme";

/** Même limite que le widget (WidgetStore.MAX_RECORDING_MS) : garder les deux identiques. */
export const MAX_VOICE_MS = 15 * 60 * 1000;

// Mêmes réglages que le widget : AAC mono 64 kb/s.
const OPTIONS = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000, isMeteringEnabled: true };

export function clock(s: number) {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

/** Supprime un vocal local (après un envoi réussi, ou Effacer). */
export function forgetVoice(uri: string | null) {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // fichier déjà parti : rien à faire
  }
}

export type VoicePhase = "idle" | "rec" | "review";

/** Enregistreur partagé : démarrer, arrêter (vers la relecture), recommencer, effacer. */
export function useVoiceNote() {
  const recorder = useAudioRecorder(OPTIONS);
  const rec = useAudioRecorderState(recorder, 120);
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [uri, setUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const levels = useRef<number[]>([]);

  async function start() {
    setError(null);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setError("Autorise le micro pour enregistrer un vocal");
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, allowsBackgroundRecording: true });
    await recorder.prepareToRecordAsync();
    levels.current = [];
    recorder.record();
    setPhase("rec");
  }

  async function stop() {
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    setUri(recorder.uri);
    setPhase("review");
  }

  async function again() {
    forgetVoice(uri);
    setUri(null);
    await start();
  }

  function erase() {
    forgetVoice(uri);
    setUri(null);
    setPhase("idle");
  }

  /** Après un envoi réussi : le fichier est supprimé, on revient au départ. */
  function sent() {
    forgetVoice(uri);
    setUri(null);
    setPhase("idle");
  }

  // Limite de durée, comme le widget : on passe en relecture, jamais à l'envoi.
  useEffect(() => {
    if (phase === "rec" && rec.durationMillis >= MAX_VOICE_MS) stop().catch((e) => setError((e as Error).message));
  }, [phase, rec.durationMillis]);

  // Onde : les derniers niveaux du micro (dB → 0..1).
  if (phase === "rec" && rec.metering !== undefined) {
    const v = Math.max(0, Math.min(1, (rec.metering + 50) / 50));
    const l = levels.current;
    if (l.length === 0 || l[l.length - 1] !== v) levels.current = [...l, v].slice(-22);
  }

  return {
    phase,
    uri,
    error,
    durationMs: rec.durationMillis,
    levels: levels.current,
    start: () => start().catch((e) => setError((e as Error).message)),
    stop: () => stop().catch((e) => setError((e as Error).message)),
    again: () => again().catch((e) => setError((e as Error).message)),
    erase,
    sent,
  };
}

export type VoiceNote = ReturnType<typeof useVoiceNote>;

/**
 * La barre du vocal : enregistrement ou relecture, selon la phase. `trailing` (par ex. la flèche
 * d'envoi de l'écran) s'affiche au bout de la relecture : l'envoi reste à l'écran.
 */
export function VoiceBar({ voice, disabled, trailing }: { voice: VoiceNote; disabled?: boolean; trailing?: ReactNode }) {
  if (voice.phase === "rec") return <RecordingBar voice={voice} />;
  if (voice.phase === "review" && voice.uri) return <ReviewBar voice={voice} uri={voice.uri} disabled={disabled} trailing={trailing} />;
  return null;
}

function RecordingBar({ voice }: { voice: VoiceNote }) {
  const bars = voice.levels.length ? voice.levels : [0.2];
  return (
    <View style={[s.bar, s.recBar]}>
      <View style={s.dot} />
      <Text style={s.time} accessibilityRole="timer">{clock(voice.durationMs / 1000)}</Text>
      <View style={s.wave} importantForAccessibility="no-hide-descendants">
        {bars.map((v, i) => (
          <View key={i} style={[s.waveBar, { height: 4 + v * 22, opacity: i % 2 ? 0.45 : 0.95 }]} />
        ))}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Arrêter" style={s.stop} onPress={voice.stop}>
        <View style={s.square} />
        <Text style={s.stopText}>Arrêter</Text>
      </Pressable>
    </View>
  );
}

function ReviewBar({ voice, uri, disabled, trailing }: { voice: VoiceNote; uri: string; disabled?: boolean; trailing?: ReactNode }) {
  const player = useAudioPlayer(uri);
  const play = useAudioPlayerStatus(player);
  const total = play.duration || voice.durationMs / 1000;

  function toggle() {
    if (play.playing) return player.pause();
    if (play.didJustFinish || (total > 0 && play.currentTime >= total - 0.2)) player.seekTo(0);
    player.play();
  }

  return (
    <View style={[s.bar, s.reviewBar]}>
      <Pressable accessibilityRole="button" accessibilityLabel={play.playing ? "Pause" : "Écouter"} style={s.play} onPress={toggle}>
        <Feather name={play.playing ? "pause" : "play"} size={20} color={C.onVoice} />
      </Pressable>
      <View style={{ flex: 1, paddingLeft: 4 }}>
        <Text style={s.label}>Note vocale</Text>
        <Text style={s.sub}>{play.playing || play.currentTime > 0 ? `${clock(play.currentTime)} / ${clock(total)}` : clock(total)}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Recommencer"
        disabled={disabled}
        style={[s.round, disabled && s.off]}
        onPress={() => { player.pause(); voice.again(); }}
      >
        <Feather name="rotate-ccw" size={19} color={C.ink} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Effacer"
        disabled={disabled}
        style={[s.round, s.roundDanger, disabled && s.off]}
        onPress={() => { player.pause(); voice.erase(); }}
      >
        <Feather name="trash-2" size={19} color={C.danger} />
      </Pressable>
      {trailing}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { height: 52, borderRadius: 26, borderWidth: 1, backgroundColor: C.panel, flexDirection: "row", alignItems: "center", gap: 8 },
  recBar: { borderColor: "rgba(255, 154, 182, 0.45)", paddingLeft: 16, paddingRight: 4, gap: 10 },
  reviewBar: { borderColor: C.line, paddingHorizontal: 4, gap: 4 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#ff5f8f" },
  time: { color: C.ink, fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"], width: 44 },
  wave: { flex: 1, height: 26, flexDirection: "row", alignItems: "center", gap: 2, overflow: "hidden" },
  waveBar: { width: 3, borderRadius: 2, backgroundColor: C.danger },
  stop: { height: 44, borderRadius: 22, paddingHorizontal: 14, backgroundColor: C.danger, flexDirection: "row", alignItems: "center", gap: 6 },
  square: { width: 12, height: 12, borderRadius: 2, backgroundColor: "#2a0714" },
  stopText: { color: "#2a0714", fontSize: 15, fontWeight: "600" },
  play: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.voice, alignItems: "center", justifyContent: "center" },
  label: { color: C.ink, fontSize: 15, fontWeight: "600" },
  sub: { color: C.mute, fontSize: 13, fontVariant: ["tabular-nums"] },
  round: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  roundDanger: {},
  off: { opacity: 0.4 },
});
