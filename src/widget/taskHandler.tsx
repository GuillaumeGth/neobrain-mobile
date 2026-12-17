// Gestionnaire des évènements du widget, appelé par Android (ajout, mise à jour, redimensionnement).
// Les clics sont des OPEN_URI : Android ouvre directement l'appli, rien à traiter ici.
import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import { BarWidget } from "./BarWidget";

export const WIDGETS = { NeoBrainBar: BarWidget } as const;

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const Widget = WIDGETS[props.widgetInfo.widgetName as keyof typeof WIDGETS];
  if (!Widget) return;
  switch (props.widgetAction) {
    case "WIDGET_ADDED":
    case "WIDGET_UPDATE":
    case "WIDGET_RESIZED":
      props.renderWidget(<Widget />);
      break;
    default:
      break;
  }
}
