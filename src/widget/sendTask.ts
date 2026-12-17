// Tâche JS sans écran lancée par le widget natif (SendService) quand on appuie sur Envoyer ou Réessayer.
// Elle réutilise la connexion OAuth (SecureStore) et les envois de l'appli : mêmes outils MCP, mêmes règles.
import { sendDone, setSignedIn } from "../../modules/neobrain-widget";
import { NotSignedIn } from "../lib/auth";
import { sendText, sendVoice } from "../lib/send";

type Data = { kind: "voice"; uri: string } | { kind: "text"; content: string };

export async function widgetSendTask(data: Data): Promise<void> {
  try {
    if (data.kind === "voice") await sendVoice(data.uri);
    else await sendText(data.content);
    sendDone(true, data.kind);
  } catch (e) {
    if (e instanceof NotSignedIn) {
      setSignedIn(false);
      sendDone(false, data.kind, "Connecte-toi dans l'appli");
      return;
    }
    const msg = e instanceof Error && /network|fetch|réseau/i.test(e.message) ? "Pas de réseau" : "Erreur de NeoBrain";
    sendDone(false, data.kind, msg);
  }
}
