// Pont JS vers le widget Android natif (modules/neobrain-widget). Absent sur iOS : les appels ne font rien.
import { requireOptionalNativeModule } from "expo";

type Native = {
  setSignedIn(signedIn: boolean): void;
  sendDone(ok: boolean, kind: string, message: string | null): void;
  refresh(): void;
};

const native = requireOptionalNativeModule<Native>("NeoBrainWidget");

/** À appeler après la connexion ou la déconnexion : le widget passe de « Connecte NeoBrain » au repos. */
export function setSignedIn(signedIn: boolean) {
  native?.setSignedIn(signedIn);
}

/** Fin d'un envoi lancé depuis le widget (appelé par la tâche JS en arrière-plan). */
export function sendDone(ok: boolean, kind: "voice" | "text", message: string | null = null) {
  native?.sendDone(ok, kind, message);
}

export function refreshWidget() {
  native?.refresh();
}
