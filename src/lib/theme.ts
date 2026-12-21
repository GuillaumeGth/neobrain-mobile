// Couleurs de NeoBrain (reprises de l'appli web, web/src/styles.css, et du graphe).
// Refonte « constellation » (maquette du 20 déc. 2026) : bleu = vocal, orange = photo,
// lavande = texte ; vert = lieux. Titres en Space Grotesk, texte en Inter, mots d'attente du chat en JetBrains Mono (polices embarquées
// par le plugin expo-font d'app.json : le nom de famille est celui du fichier).
export const C = {
  bg: "#03040b",
  panel: "#0b0d1f",
  panel2: "#1a1d33",
  ink: "#eef3ff",
  mute: "#9ea9c4",
  dim: "#8b95b3",
  line: "rgba(190, 210, 255, 0.25)",
  hair: "rgba(190, 210, 255, 0.14)",
  voice: "#bfe6ff",
  onVoice: "#071226",
  photo: "#ffc58f",
  onPhoto: "#2a1608",
  text: "#b98cff",
  pink: "#ff5f8f",
  green: "#3dffb5",
  yellow: "#ffd166",
  bubble: "#1a2250",
  danger: "#ff9ab6",
  ok: "#3dffb5",
};

export const F = {
  body: "Inter_400Regular",
  medium: "Inter_500Medium",
  semi: "Inter_600SemiBold",
  title: "SpaceGrotesk_600SemiBold",
  titleBold: "SpaceGrotesk_700Bold",
  /** Mots farfelus pendant que le chat réfléchit (ThinkingWords). */
  mono: "JetBrainsMono_500Medium",
};

/** Couleur d'un souvenir selon sa source (cartes, icônes). */
export function kindColor(kind: "voice" | "photo" | "text"): string {
  return kind === "voice" ? C.voice : kind === "photo" ? C.photo : C.text;
}
