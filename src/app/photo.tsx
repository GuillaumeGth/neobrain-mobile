// Photo (ouvert par l'appareil photo du widget) : l'appareil photo s'ouvre tout de suite ; on peut
// ajouter d'autres photos ou piocher dans la galerie, puis une note écrite OU vocale, et Envoyer.
// Maquette : rangée « Écran photo, revu ». La note vocale suit le même parcours que le vocal du
// widget (composant VoiceNote) ; rien ne part sans Envoyer.
import Feather from "@expo/vector-icons/Feather";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
import { ErrorLine } from "../components/ui";
import { useVoiceNote, VoiceBar } from "../components/VoiceNote";
import { NotSignedIn } from "../lib/auth";
import { sendPhotos, type PhotoProgress } from "../lib/send";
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
  const [error, setError] = useState<string | null>(null);
  const opened = useRef(false);
  // Ce qui est déjà parti : un nouvel essai reprend là, sans recréer le souvenir.
  const progress = useRef<PhotoProgress>({ attached: [] });

  function add(uris: string[]) {
    setPhotos((p) => {
      const next = [...p, ...uris].slice(0, MAX);
      setSelected(next.length - 1);
      return next;
    });
  }

  async function camera() {
    setError(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setError("Autorise l'appareil photo, ou choisis dans la galerie");
      return;
    }
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.85 });
    if (!r.canceled) add(r.assets.map((a) => a.uri));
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

  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    camera().catch((e) => setError((e as Error).message));
  }, []);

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
      await sendPhotos(photos, withVoice ? { voiceUri: voice.uri! } : { text: note }, progress.current);
      if (withVoice) voice.sent();
      router.replace({ pathname: "/", params: { sent: "photo" } });
    } catch (e) {
      if (e instanceof NotSignedIn) router.replace("/");
      setError(`${(e as Error).message}. Réessaie.`);
    } finally {
      setSending(false);
    }
  }

  const tile = (label: string, icon: ReactNode, onPress: () => void, style: object) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={photos.length >= MAX || sending || started}
      style={[s.tile, style, (photos.length >= MAX || started) && s.off]}
      onPress={onPress}
    >
      {icon}
    </Pressable>
  );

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

        <View style={s.body}>
          {photos[selected] ? (
            <View style={s.preview}>
              <Image source={{ uri: photos[selected] }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="Aperçu de la photo" />
              {started ? null : (
                <Pressable accessibilityRole="button" accessibilityLabel="Retirer cette photo" style={s.remove} onPress={removeSelected}>
                  <Feather name="trash-2" size={18} color={C.ink} />
                </Pressable>
              )}
            </View>
          ) : (
            <View style={[s.preview, s.empty]}>
              <Pressable accessibilityRole="button" style={[s.bigBtn, s.bigPhoto]} onPress={camera}>
                <Feather name="camera" size={20} color={C.onPhoto} />
                <Text style={[s.bigText, { color: C.onPhoto }]}>Prendre une photo</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={[s.bigBtn, s.bigOutline]} onPress={gallery}>
                <Feather name="image" size={20} color={C.ink} />
                <Text style={s.bigText}>Choisir dans la galerie</Text>
              </Pressable>
            </View>
          )}

          {photos.length ? (
            <ScrollView horizontal style={s.strip} contentContainerStyle={s.stripRow} keyboardShouldPersistTaps="handled">
              {photos.map((uri, i) => (
                <Pressable key={uri + i} accessibilityRole="button" accessibilityLabel={`Photo ${i + 1}`} onPress={() => setSelected(i)}>
                  <Image source={{ uri }} style={[s.thumb, i === selected && s.thumbOn]} />
                </Pressable>
              ))}
              {tile("Prendre une autre photo", <Feather name="camera" size={22} color={C.photo} />, camera, s.tileCam)}
              {tile("Galerie", <Feather name="image" size={22} color={C.ink} />, gallery, s.tileGal)}
            </ScrollView>
          ) : null}

          {voice.phase === "idle" ? (
            <View style={s.note}>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Note (facultatif)"
                placeholderTextColor={C.mute}
                accessibilityLabel="Note facultative"
                style={s.input}
                maxLength={2000}
                editable={!sending && !started}
              />
              {/* On tape OU on parle : le micro n'apparaît que si la note est vide. */}
              {note.trim() ? null : (
                <Pressable accessibilityRole="button" accessibilityLabel="Note vocale" style={s.mic} onPress={voice.start} disabled={sending}>
                  <Feather name="mic" size={20} color={C.onVoice} />
                </Pressable>
              )}
            </View>
          ) : (
            <VoiceBar voice={voice} disabled={sending || started} />
          )}

          <ErrorLine message={error ?? voice.error} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Envoyer à NeoBrain"
            accessibilityState={{ disabled: !canSend, busy: sending }}
            disabled={!canSend}
            onPress={send}
            style={[s.send, !canSend && s.sendOff]}
          >
            {sending ? <ActivityIndicator color={C.onPhoto} /> : <Feather name="send" size={20} color={C.onPhoto} />}
            <Text style={s.sendText}>Envoyer à NeoBrain</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: C.bg },
  head: { flexDirection: "row", alignItems: "center", height: 44, paddingLeft: 6, paddingRight: 20 },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  mute: { color: C.mute, fontSize: 13 },
  body: { flex: 1, paddingHorizontal: 20, paddingTop: 4, gap: 12 },
  preview: { flex: 1, minHeight: 0, borderRadius: 24, overflow: "hidden", backgroundColor: C.panel },
  empty: { alignItems: "center", justifyContent: "center", gap: 12, borderWidth: 1, borderColor: C.line, padding: 24 },
  bigBtn: { height: 52, borderRadius: 26, paddingHorizontal: 22, flexDirection: "row", alignItems: "center", gap: 10 },
  bigPhoto: { backgroundColor: C.photo },
  bigOutline: { borderWidth: 1.5, borderColor: C.line },
  bigText: { color: C.ink, fontSize: 16, fontWeight: "600" },
  remove: { position: "absolute", right: 12, top: 12, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(3, 4, 11, 0.7)", alignItems: "center", justifyContent: "center" },
  strip: { flexGrow: 0 },
  stripRow: { gap: 8, alignItems: "center", padding: 3 },
  thumb: { width: 56, height: 56, borderRadius: 12 },
  thumbOn: { borderWidth: 2, borderColor: C.photo },
  tile: { width: 56, height: 56, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  tileCam: { borderWidth: 1.5, borderStyle: "dashed", borderColor: C.photo },
  tileGal: { borderWidth: 1.5, borderColor: C.line },
  off: { opacity: 0.4 },
  note: { height: 56, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.panel, flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 6 },
  input: { flex: 1, color: C.ink, fontSize: 16, height: 54 },
  mic: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.voice, alignItems: "center", justifyContent: "center" },
  send: { height: 56, borderRadius: 28, backgroundColor: C.photo, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  sendOff: { opacity: 0.35 },
  sendText: { color: C.onPhoto, fontSize: 17, fontWeight: "600" },
});
