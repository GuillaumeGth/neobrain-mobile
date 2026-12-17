// Widget d'accueil Android « barre » (forme B de la maquette) : façon barre de recherche Google.
// Taper dans la barre ouvre la saisie texte, la caméra ouvre la photo, le micro ouvre le vocal.
// Le widget n'envoie jamais rien : il ouvre seulement l'écran voulu de l'appli (liens neobrain://…).
import { FlexWidget, SvgWidget, TextWidget } from "react-native-android-widget";

const BG = "#0b0d1f";
const BORD = "#1c2142";
const MUTE = "#9ea9c4";

const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
<circle cx="6" cy="8" r="2.6" fill="#bfe6ff"/><circle cx="17" cy="6" r="2" fill="#ffc58f"/>
<circle cx="12" cy="17" r="3" fill="#3dffb5"/>
<path d="M6 8 L17 6 M6 8 L12 17 M17 6 L12 17" stroke="#9ea9c4" stroke-width="0.8" stroke-opacity="0.6"/></svg>`;

const CAMERA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#ffc58f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`;

const MIC = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#071226" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>`;

const ouvrir = (chemin: string) => ({ clickAction: "OPEN_URI", clickActionData: { uri: `neobrain://${chemin}` } });

export function BarWidget() {
  return (
    <FlexWidget
      style={{
        height: "match_parent",
        width: "match_parent",
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: BG,
        borderRadius: 28,
        borderWidth: 1,
        borderColor: BORD,
        paddingLeft: 14,
        paddingRight: 6,
      }}
    >
      <FlexWidget
        {...ouvrir("texte")}
        style={{ flex: 1, height: "match_parent", flexDirection: "row", alignItems: "center" }}
      >
        <SvgWidget svg={LOGO} style={{ width: 22, height: 22, marginRight: 10 }} />
        <TextWidget text="Un souvenir…" maxLines={1} style={{ fontSize: 16, color: MUTE }} />
      </FlexWidget>
      <FlexWidget
        {...ouvrir("photo")}
        style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22 }}
      >
        <SvgWidget svg={CAMERA} style={{ width: 22, height: 22 }} />
      </FlexWidget>
      <FlexWidget
        {...ouvrir("vocal")}
        style={{
          width: 44,
          height: 44,
          marginLeft: 4,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 22,
          backgroundColor: "#bfe6ff",
        }}
      >
        <SvgWidget svg={MIC} style={{ width: 20, height: 20 }} />
      </FlexWidget>
    </FlexWidget>
  );
}
