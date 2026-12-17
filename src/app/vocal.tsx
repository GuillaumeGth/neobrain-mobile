// neobrain://vocal : le widget ouvre ce lien quand le micro n'est pas encore autorisé.
// On demande l'autorisation, on rafraîchit le widget, puis on revient au chat : l'enregistrement
// se fait dans le widget (l'appli sert à lire le brain).
import { requestRecordingPermissionsAsync } from "expo-audio";
import { router } from "expo-router";
import { useEffect } from "react";
import { refreshWidget } from "../../modules/neobrain-widget";
import { Screen } from "../components/ui";

export default function Vocal() {
  useEffect(() => {
    requestRecordingPermissionsAsync()
      .catch(() => null)
      .finally(() => {
        refreshWidget();
        router.replace("/");
      });
  }, []);
  return <Screen>{null}</Screen>;
}
