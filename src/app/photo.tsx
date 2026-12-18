// Photo : l'appareil photo s'ouvre tout de suite ; on peut ajouter d'autres photos ou piocher dans la galerie,
// écrire une note facultative, puis Envoyer.
import Feather from "@expo/vector-icons/Feather";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { ErrorLine, Pill, Screen } from "../components/ui";
import { NotSignedIn } from "../lib/auth";
import { sendPhotos } from "../lib/send";
import { C } from "../lib/theme";

const MAX = 10;

export default function Photo() {
  const [photos, setPhotos] = useState<string[]>([]);
  const [selected, setSelected] = useState(0);
  // Une note peut arriver de la carte texte du widget (neobrain://photo?note=…).
  const params = useLocalSearchParams<{ note?: string }>();
  const [note, setNote] = useState(params.note ?? "");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const opened = useRef(false);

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

  async function send() {
    setSending(true);
    setError(null);
    try {
      await sendPhotos(photos, note);
      router.replace({ pathname: "/", params: { sent: "photo" } });
    } catch (e) {
      if (e instanceof NotSignedIn) router.replace("/");
      setError(`${(e as Error).message}. Réessaie.`);
    } finally {
      setSending(false);
    }
  }

  return (
    <Screen>
      <View style={s.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer" style={s.close} onPress={() => router.replace("/")}>
          <Feather name="x" size={22} color={C.ink} />
        </Pressable>
        <Text style={s.title}>Nouvelle photo</Text>
        <Text style={s.mute}>{photos.length > 1 ? `${photos.length} photos` : ""}</Text>
      </View>

      <View style={s.preview}>
        {photos[selected] ? (
          <>
            <Image source={{ uri: photos[selected] }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="Aperçu de la photo" />
            <Pressable accessibilityRole="button" accessibilityLabel="Retirer cette photo" style={s.remove} onPress={removeSelected}>
              <Feather name="trash-2" size={18} color={C.ink} />
            </Pressable>
          </>
        ) : (
          <Text style={s.mute}>Aucune photo pour l'instant</Text>
        )}
      </View>

      <View style={s.row}>
        <ScrollView horizontal contentContainerStyle={{ gap: 8 }} style={{ flex: 1 }}>
          {photos.map((uri, i) => (
            <Pressable key={uri + i} accessibilityRole="button" accessibilityLabel={`Photo ${i + 1}`} onPress={() => setSelected(i)}>
              <Image source={{ uri }} style={[s.thumb, i === selected && s.thumbOn]} />
            </Pressable>
          ))}
          {photos.length < MAX ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Prendre une autre photo" style={s.more} onPress={camera}>
              <Feather name="camera" size={20} color={C.photo} />
            </Pressable>
          ) : null}
        </ScrollView>
        <Pill label="Galerie" kind="outline" onPress={gallery} disabled={photos.length >= MAX} />
      </View>

      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Note (facultatif)"
        placeholderTextColor={C.mute}
        accessibilityLabel="Note facultative"
        style={s.input}
        maxLength={2000}
      />
      <ErrorLine message={error} />
      <Pill
        label="Envoyer à NeoBrain"
        kind="photo"
        big
        busy={sending}
        disabled={!photos.length}
        icon={sending ? null : <Feather name="send" size={22} color={C.onPhoto} />}
        onPress={send}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 8 },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center", marginLeft: -10 },
  title: { color: C.ink, fontSize: 17, fontWeight: "600", flex: 1 },
  mute: { color: C.mute, fontSize: 13 },
  preview: { flex: 1, borderRadius: 24, overflow: "hidden", backgroundColor: C.panel, alignItems: "center", justifyContent: "center" },
  remove: { position: "absolute", right: 12, top: 12, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(3, 4, 11, 0.7)", alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  thumb: { width: 56, height: 56, borderRadius: 12 },
  thumbOn: { borderWidth: 2, borderColor: C.photo },
  more: { width: 56, height: 56, borderRadius: 12, borderWidth: 1.5, borderStyle: "dashed", borderColor: C.photo, alignItems: "center", justifyContent: "center" },
  input: { minHeight: 48, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.panel, color: C.ink, paddingHorizontal: 16, fontSize: 16 },
});
