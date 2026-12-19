// Appareil photo dans l'appli, avec tes photos récentes en bande dessous (maquette : rangée
// « Appareil photo avec la galerie dessous », validée le 20 déc. 2026).
// Un tap sur une vignette la choisit (numéro orange), un autre la retire ; le déclencheur prend une
// photo, l'ajoute au choix et reste sur le viseur. Le bouton orange « n → » rend le choix à l'écran
// photo (note, vocal, Envoyer). L'icône galerie ouvre toute la galerie. Rien n'est envoyé ici.
import Feather from "@expo/vector-icons/Feather";
import { CameraView, useCameraPermissions, type CameraType } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as MediaLibrary from "expo-media-library/legacy";
import { useEffect, useRef, useState } from "react";
import { FlatList, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "../lib/theme";

const RECENT = 60;

type Props = {
  /** Nombre de photos qu'on peut encore ajouter. */
  room: number;
  onDone: (uris: string[]) => void;
  onClose: () => void;
};

export function CameraCapture({ room, onDone, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const cam = useRef<CameraView>(null);
  const [perm, askPerm] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>("back");
  const [flash, setFlash] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (perm && !perm.granted && perm.canAskAgain) askPerm();
  }, [perm, askPerm]);

  // Photos récentes : seulement si l'accès est donné (Android peut n'en autoriser qu'une partie).
  useEffect(() => {
    (async () => {
      const p = await MediaLibrary.requestPermissionsAsync(false, ["photo"]);
      if (!p.granted) return;
      const page = await MediaLibrary.getAssetsAsync({
        first: RECENT,
        mediaType: MediaLibrary.MediaType.photo,
        sortBy: [[MediaLibrary.SortBy.creationTime, false]],
      });
      setRecent(page.assets.map((a) => a.uri));
    })().catch(() => setRecent([]));
  }, []);

  const full = chosen.length >= room;

  function toggle(uri: string) {
    setChosen((c) => (c.includes(uri) ? c.filter((u) => u !== uri) : c.length >= room ? c : [...c, uri]));
  }

  async function shoot() {
    if (!cam.current || busy || full) return;
    setBusy(true);
    setError(null);
    try {
      const pic = await cam.current.takePictureAsync({ quality: 0.85 });
      // La photo prise rejoint la bande, en tête, déjà choisie ; on reste sur le viseur.
      setRecent((r) => [pic.uri, ...r]);
      setChosen((c) => [...c, pic.uri]);
    } catch (e) {
      setError(`Photo pas prise : ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function wholeGallery() {
    setError(null);
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: Math.max(1, room - chosen.length),
      quality: 0.85,
    });
    if (!r.canceled) onDone([...chosen, ...r.assets.map((a) => a.uri)].slice(0, room));
  }

  if (perm && !perm.granted) {
    return (
      <View style={[s.screen, s.center, { paddingTop: insets.top }]}>
        <Text style={s.askTitle}>Autorise l'appareil photo</Text>
        <Text style={s.askText}>Ou choisis directement dans ta galerie.</Text>
        <View style={s.askRow}>
          {perm.canAskAgain ? (
            <Pressable accessibilityRole="button" style={s.askBtn} onPress={askPerm}>
              <Text style={s.askBtnText}>Autoriser</Text>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" style={[s.askBtn, s.askAlt]} onPress={() => { wholeGallery().catch((e) => setError((e as Error).message)); }}>
            <Text style={[s.askBtnText, s.askAltText]}>Galerie</Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer" style={[s.round, s.closeAbs, { top: insets.top + 12 }]} onPress={onClose}>
          <Feather name="x" size={22} color="#fff" />
        </Pressable>
      </View>
    );
  }

  return (
    <View style={s.screen}>
      {perm?.granted ? (
        <CameraView ref={cam} style={StyleSheet.absoluteFill} facing={facing} flash={flash ? "on" : "off"} />
      ) : null}

      <View style={[s.top, { top: insets.top + 12 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer" style={s.round} onPress={onClose}>
          <Feather name="x" size={22} color="#fff" />
        </Pressable>
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel="Flash"
          accessibilityState={{ checked: flash }}
          style={s.round}
          onPress={() => setFlash((f) => !f)}
        >
          <Feather name={flash ? "zap" : "zap-off"} size={22} color={flash ? C.photo : "#fff"} />
        </Pressable>
      </View>

      <View style={[s.bottom, { paddingBottom: insets.bottom + 24 }]}>
        {error ? <Text style={s.error}>{error}</Text> : null}
        {recent.length ? (
          <FlatList
            horizontal
            data={recent}
            keyExtractor={(u) => u}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.stripRow}
            renderItem={({ item }) => {
              const n = chosen.indexOf(item) + 1;
              return (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: n > 0, disabled: !n && full }}
                  accessibilityLabel={n ? `Photo choisie, numéro ${n}` : "Photo récente"}
                  onPress={() => toggle(item)}
                >
                  <Image source={{ uri: item }} style={[s.thumb, n > 0 && s.thumbOn]} />
                  {n ? (
                    <View style={s.badge}>
                      <Text style={s.badgeText}>{n}</Text>
                    </View>
                  ) : (
                    <View style={s.ring} />
                  )}
                </Pressable>
              );
            }}
          />
        ) : null}

        <View style={s.controls}>
          <View style={s.side}>
            <Pressable accessibilityRole="button" accessibilityLabel="Toute la galerie" style={s.roundBig} onPress={() => { wholeGallery().catch((e) => setError((e as Error).message)); }}>
              <Feather name="image" size={24} color="#fff" />
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Prendre la photo"
            accessibilityState={{ disabled: busy || full, busy }}
            disabled={busy || full}
            style={[s.shutter, (busy || full) && s.dim]}
            onPress={shoot}
          >
            <View style={s.shutterIn} />
          </Pressable>
          <View style={[s.side, s.sideEnd]}>
            {chosen.length ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Continuer avec ${chosen.length} photo${chosen.length > 1 ? "s" : ""}`} style={s.next} onPress={() => onDone(chosen)}>
                <Text style={s.nextText}>{chosen.length}</Text>
                <Feather name="arrow-right" size={20} color={C.onPhoto} />
              </Pressable>
            ) : (
              <Pressable accessibilityRole="button" accessibilityLabel="Changer de caméra" style={s.roundBig} onPress={() => setFacing((f) => (f === "back" ? "front" : "back"))}>
                <Feather name="refresh-cw" size={24} color="#fff" />
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "#000", zIndex: 10 },
  center: { alignItems: "center", justifyContent: "center", gap: 10, padding: 24, backgroundColor: C.bg },
  top: { position: "absolute", left: 16, right: 16, flexDirection: "row", justifyContent: "space-between" },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(3, 4, 11, 0.55)", alignItems: "center", justifyContent: "center" },
  roundBig: { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(3, 4, 11, 0.55)", alignItems: "center", justifyContent: "center" },
  closeAbs: { position: "absolute", left: 16 },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, gap: 22, backgroundColor: "rgba(0, 0, 0, 0.55)", paddingTop: 12 },
  stripRow: { gap: 6, paddingHorizontal: 8 },
  thumb: { width: 96, height: 96, borderRadius: 12 },
  thumbOn: { borderWidth: 3, borderColor: C.photo },
  ring: { position: "absolute", right: 6, top: 6, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: "rgba(255, 255, 255, 0.85)" },
  badge: { position: "absolute", right: 6, top: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: C.photo, alignItems: "center", justifyContent: "center" },
  badgeText: { color: C.onPhoto, fontSize: 13, fontWeight: "700" },
  controls: { flexDirection: "row", alignItems: "center", paddingHorizontal: 24 },
  side: { flex: 1, flexDirection: "row" },
  sideEnd: { justifyContent: "flex-end" },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  shutterIn: { width: 60, height: 60, borderRadius: 30, backgroundColor: "#fff" },
  dim: { opacity: 0.4 },
  next: { height: 52, borderRadius: 26, paddingLeft: 20, paddingRight: 18, backgroundColor: C.photo, flexDirection: "row", alignItems: "center", gap: 8 },
  nextText: { color: C.onPhoto, fontSize: 16, fontWeight: "700" },
  error: { color: C.danger, fontSize: 13, textAlign: "center", paddingHorizontal: 16 },
  askTitle: { color: C.ink, fontSize: 20, fontWeight: "600" },
  askText: { color: C.mute, fontSize: 15 },
  askRow: { flexDirection: "row", gap: 12, marginTop: 8 },
  askBtn: { height: 48, paddingHorizontal: 22, borderRadius: 24, backgroundColor: C.photo, alignItems: "center", justifyContent: "center" },
  askBtnText: { color: C.onPhoto, fontSize: 16, fontWeight: "600" },
  askAlt: { backgroundColor: C.panel, borderWidth: 1, borderColor: C.line },
  askAltText: { color: C.ink },
});
