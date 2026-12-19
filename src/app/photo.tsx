// Photo (ouvert par l'appareil photo du widget) : notre appareil photo (CameraCapture, viseur et
// photos récentes en bande) s'ouvre tout de suite ; on choisit une ou plusieurs photos, puis une
// note écrite OU vocale, et Envoyer. Le « + » rouvre le même appareil photo.
// Maquette : rangée « Écran photo, v3 » (une seule barre en bas, comme le chat). La note vocale suit le même parcours que le vocal du
// widget (composant VoiceNote) ; rien ne part sans Envoyer.
import Feather from "@expo/vector-icons/Feather";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CameraCapture } from "../components/CameraCapture";
import { Toast, useToast } from "../components/Toast";
import { ErrorLine } from "../components/ui";
import { useVoiceNote, VoiceBar } from "../components/VoiceNote";
import { NotSignedIn } from "../lib/auth";
import { sendPhotos, type PhotoProgress, type Step } from "../lib/send";
import { C } from "../lib/theme";

const MAX = 10;

export default function Photo() {
  const insets = useSafeAreaInsets();
  const [photos, setPhotos] = useState<string[]>([]);
  const [selected, setSelected] = useState(0);
  // Une note peut arriver de la carte texte du widget (neobrain://photo?note=…).
  const params = useLocalSearchParams<{ note?: string }>();
  const [note, setNote] = useState(params.note ?? "");
  const voice = useVoiceNote();
  const [sending, setSending] = useState(false);
  const [step, setStep] = useState<Step | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  // L'appareil photo est ouvert d'office (c'est ce qu'attend le bouton caméra du widget).
  const [shooting, setShooting] = useState(true);
  // Ce qui est déjà parti : un nouvel essai reprend là, sans recréer le souvenir.
  const progress = useRef<PhotoProgress>({ attached: [] });

  function add(uris: string[]) {
    setPhotos((p) => {
      const next = [...p, ...uris].slice(0, MAX);
      setSelected(next.length - 1);
      return next;
    });
  }

  async function gallery() {
    setError(null);
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX - photos.length,
      quality: 0.85,
    });
    if (!r.canceled) add(r.assets.map((a) => a.uri));
  }

  function removeSelected() {
    setPhotos((p) => p.filter((_, i) => i !== selected));
    setSelected(0);
  }

  const recording = voice.phase === "rec";
  const started = progress.current.memory !== undefined;
  const canSend = photos.length > 0 && !recording && !sending;

  async function send() {
    if (!canSend) return;
    setSending(true);
    setError(null);
    try {
      const withVoice = voice.phase === "review" && voice.uri;
      await sendPhotos(photos, withVoice ? { voiceUri: voice.uri! } : { text: note }, progress.current, (st) => {
        setStep(st);
        if (st.kind === "retry") toast.show(`Réseau lent, nouvel essai (${st.attempt} sur ${st.of})…`, "offline");
      });
      if (withVoice) voice.sent();
      router.replace({ pathname: "/", params: { sent: "photo", n: String(photos.length) } });
    } catch (e) {
      if (e instanceof NotSignedIn) return router.replace("/");
      const done = progress.current.attached.length;
      if (/pas de réseau/i.test((e as Error).message)) toast.show("Pas de réseau", "offline");
      // Réessayer reprend là où ça s'est arrêté : les photos déjà parties ne repartent pas.
      setError(`${(e as Error).message}.${done ? ` ${done} photo${done > 1 ? "s" : ""} déjà dans NeoBrain.` : ""} Touche la flèche pour réessayer.`);
    } finally {
      setSending(false);
      setStep(null);
    }
  }

  const full = photos.length >= MAX || sending || started;

  function more() {
    setError(null);
    setShooting(true);
  }

  const sendButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Envoyer à NeoBrain"
      accessibilityState={{ disabled: !canSend, busy: sending }}
      disabled={!canSend}
      onPress={send}
      style={[s.send, !canSend && s.sendOff]}
    >
      {sending ? <ActivityIndicator color={C.onPhoto} /> : <Feather name="arrow-up" size={22} color={canSend ? C.onPhoto : "#5b6380"} />}
    </Pressable>
  );

  if (shooting) {
    return (
      <CameraCapture
        room={MAX - photos.length}
        onDone={(uris) => {
          add(uris);
          setShooting(false);
        }}
        onClose={() => (photos.length ? setShooting(false) : router.replace("/"))}
      />
    );
  }

  return (
    <KeyboardAvoidingView style={s.flex} behavior="padding">
      <View style={[s.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + 12 }]}>
        <View style={s.head}>
          <Pressable accessibilityRole="button" accessibilityLabel="Fermer" style={s.close} onPress={() => router.replace("/")}>
            <Feather name="x" size={22} color={C.ink} />
          </Pressable>
          <View style={s.flex} />
          <Text style={s.mute}>{photos.length > 1 ? `${photos.length} photos` : ""}</Text>
        </View>

        {photos[selected] ? (
          <>
            <View style={s.preview}>
              <Image source={{ uri: photos[selected] }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="Aperçu de la photo" />
              {started ? null : (
                <Pressable accessibilityRole="button" accessibilityLabel="Retirer cette photo" style={s.remove} onPress={removeSelected}>
                  <Feather name="x" size={18} color={C.ink} />
                </Pressable>
              )}
            </View>
            <ScrollView horizontal style={s.strip} contentContainerStyle={s.stripRow} keyboardShouldPersistTaps="handled">
              {photos.map((uri, i) => (
                <Pressable key={uri + i} accessibilityRole="button" accessibilityLabel={`Photo ${i + 1}`} onPress={() => setSelected(i)}>
                  <Image source={{ uri }} style={[s.thumb, i === selected && s.thumbOn]} />
                  {progress.current.attached.includes(uri) ? (
                    <View style={s.tick} accessibilityLabel="Déjà dans NeoBrain">
                      <Feather name="check" size={12} color={C.ok} />
                    </View>
                  ) : null}
                </Pressable>
              ))}
              <Pressable accessibilityRole="button" accessibilityLabel="Ajouter une photo" disabled={full} style={[s.plus, full && s.off]} onPress={more}>
                <Feather name="plus" size={22} color={C.photo} />
              </Pressable>
            </ScrollView>
          </>
        ) : (
          <View style={s.empty}>
            <Text style={s.emptyTitle}>Ajoute une photo</Text>
            <View style={s.tiles}>
              <Pressable accessibilityRole="button" style={s.bigTile} onPress={more}>
                <Feather name="camera" size={30} color={C.photo} />
                <Text style={s.tileText}>Appareil photo</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={s.bigTile} onPress={gallery}>
                <Feather name="image" size={30} color={C.voice} />
                <Text style={s.tileText}>Galerie</Text>
              </Pressable>
            </View>
          </View>
        )}

        <ErrorLine message={error ?? voice.error} />

        <View style={s.bottom}>
          {sending ? (
            // Loader : comme l'état « Envoi à NeoBrain… » du widget, avec l'étape en cours.
            <View style={s.sendingBar} accessibilityLiveRegion="polite">
              <ActivityIndicator color={C.photo} />
              <View style={s.flex}>
                <Text style={s.sendingText}>
                  {step?.kind === "voice" ? "Envoi de la note vocale…" : step ? `Envoi de la photo ${step.n} sur ${step.total}…` : "Envoi à NeoBrain…"}
                </Text>
                <View style={s.track}>
                  <View style={[s.trackFill, { width: `${step && step.kind !== "voice" ? ((step.n - 1) / step.total) * 100 : 0}%` }]} />
                </View>
              </View>
            </View>
          ) : voice.phase === "idle" ? (
            <View style={s.composer}>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Ajoute une note…"
                placeholderTextColor={C.mute}
                accessibilityLabel="Note facultative"
                style={s.input}
                multiline
                maxLength={2000}
                editable={!sending && !started}
              />
              {/* On tape OU on parle : le micro n'apparaît que si la note est vide. */}
              {note.trim() ? null : (
                <Pressable accessibilityRole="button" accessibilityLabel="Note vocale" style={s.mic} onPress={voice.start} disabled={sending}>
                  <Feather name="mic" size={22} color={C.voice} />
                </Pressable>
              )}
              {sendButton}
            </View>
          ) : (
            <VoiceBar voice={voice} disabled={sending || started} trailing={sendButton} />
          )}
        </View>
        <Toast shown={toast.shown} bottom={insets.bottom + 140} />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: C.bg, gap: 12 },
  head: { flexDirection: "row", alignItems: "center", height: 48, paddingLeft: 6, paddingRight: 16 },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  mute: { color: C.mute, fontSize: 13 },
  preview: { flex: 1, minHeight: 0, marginHorizontal: 12, borderRadius: 28, overflow: "hidden", backgroundColor: C.panel },
  remove: { position: "absolute", right: 12, top: 12, width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(3, 4, 11, 0.6)", alignItems: "center", justifyContent: "center" },
  strip: { flexGrow: 0 },
  stripRow: { gap: 8, alignItems: "center", paddingHorizontal: 16, paddingVertical: 3 },
  thumb: { width: 56, height: 56, borderRadius: 14 },
  thumbOn: { borderWidth: 2, borderColor: C.photo },
  plus: { width: 56, height: 56, borderRadius: 14, backgroundColor: C.panel, alignItems: "center", justifyContent: "center" },
  off: { opacity: 0.4 },
  tick: { position: "absolute", right: 3, bottom: 3, width: 18, height: 18, borderRadius: 9, backgroundColor: "rgba(3, 4, 11, 0.7)", alignItems: "center", justifyContent: "center" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 18 },
  emptyTitle: { color: C.ink, fontSize: 20, fontWeight: "600" },
  tiles: { flexDirection: "row", gap: 14 },
  bigTile: { width: 156, height: 156, borderRadius: 28, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", gap: 12 },
  tileText: { color: C.ink, fontSize: 15, fontWeight: "600" },
  bottom: { marginHorizontal: 12 },
  composer: { minHeight: 52, borderRadius: 26, borderWidth: 1, borderColor: C.line, backgroundColor: C.panel, flexDirection: "row", alignItems: "flex-end", gap: 4, padding: 4, paddingLeft: 18 },
  input: { flex: 1, color: C.ink, fontSize: 16, maxHeight: 120, paddingVertical: 12 },
  mic: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.photo, alignItems: "center", justifyContent: "center" },
  sendOff: { backgroundColor: C.panel2 },
  sendingBar: { minHeight: 52, borderRadius: 26, borderWidth: 1, borderColor: C.line, backgroundColor: C.panel, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 18, paddingVertical: 10 },
  sendingText: { color: C.ink, fontSize: 15, marginBottom: 6 },
  track: { height: 4, borderRadius: 2, backgroundColor: C.panel2, overflow: "hidden" },
  trackFill: { height: 4, backgroundColor: C.photo },
});
