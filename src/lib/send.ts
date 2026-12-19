// Envoi vers NeoBrain. Chaque fonction n'est appelée qu'après un tap sur Envoyer : rien ne part seul.
import { File, UploadType } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { NotSignedIn } from "./auth";
import { callTool } from "./mcp";

type Upload = { upload_url: string; headers: Record<string, string> };

// Un envoi qui n'avance plus est coupé : sans ça, un PUT bloqué faisait tourner l'écran sans fin.
const STALL_MS = 30_000; // aucun octet envoyé pendant 30 s
const MAX_PUT_MS = 5 * 60_000; // et jamais plus de 5 min pour un fichier

export class SendError extends Error {}

async function put(uri: string, u: Upload) {
  const ctrl = new AbortController();
  let last = Date.now();
  const started = last;
  const watch = setInterval(() => {
    const now = Date.now();
    if (now - last > STALL_MS || now - started > MAX_PUT_MS) ctrl.abort();
  }, 2_000);
  try {
    const r = await new File(uri).upload(u.upload_url, {
      httpMethod: "PUT",
      uploadType: UploadType.BINARY_CONTENT,
      headers: u.headers,
      signal: ctrl.signal,
      onProgress: () => { last = Date.now(); },
    });
    if (r.status < 200 || r.status >= 300) throw new SendError(`le serveur a refusé le fichier (${r.status})`);
  } catch (e) {
    if (ctrl.signal.aborted) throw new SendError("le réseau ne répond plus");
    throw e;
  } finally {
    clearInterval(watch);
  }
}

/** Photos réduites à 1600 px de côté (JPEG 0,8) avant l'envoi, comme le recommande le serveur. */
const MAX_SIDE = 1600;
async function shrink(uri: string): Promise<string> {
  try {
    const img = await ImageManipulator.manipulate(uri).renderAsync();
    const big = Math.max(img.width, img.height);
    const ctx = ImageManipulator.manipulate(uri);
    if (big > MAX_SIDE) ctx.resize(img.width >= img.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
    const out = await (await ctx.renderAsync()).saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
    return out.uri;
  } catch {
    return uri; // si la réduction échoue, on envoie l'original
  }
}

function extOf(uri: string, fallback: string): string {
  return uri.split("?")[0].match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase() ?? fallback;
}

export type Sent = { id: string; already_added?: boolean; transcript?: string };

/** Vocal : adresse signée, envoi du fichier, puis transcription et souvenir (add_voice). */
export async function sendVoice(uri: string): Promise<Sent> {
  const up = await callTool<Upload & { upload_path: string }>("request_voice_upload", { filename: `vocal.${extOf(uri, "m4a")}` });
  await put(uri, up);
  return await callTool<Sent>("add_voice", { upload_path: up.upload_path, extract: true });
}

/**
 * Nouvel essai automatique (maquette « Envoi des photos », 20 déc. 2026) : jusqu'à 3 essais en tout,
 * après 2 s puis 5 s. Seulement pour l'envoi du fichier (adresse signée + PUT), qui ne crée rien :
 * add_photo / attach_photo ne sont jamais relancés seuls, pour ne pas créer de doublon.
 */
const RETRY_DELAYS = [2_000, 5_000];
export const MAX_TRIES = RETRY_DELAYS.length + 1;

async function withRetry<T>(fn: () => Promise<T>, onRetry?: (attempt: number) => void): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      const delay = RETRY_DELAYS[attempt - 1];
      if (delay === undefined || !retryable(e)) throw e;
      onRetry?.(attempt + 1);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
}

/** Réseau coupé, lent ou serveur indisponible : ça vaut un nouvel essai. Pas une connexion expirée. */
function retryable(e: unknown): boolean {
  if (e instanceof NotSignedIn) return false;
  const m = e instanceof Error ? e.message : String(e);
  return /réseau|délai|timeout|network|ne répond|\((5\d\d|429)\)/i.test(m);
}

/** Où en est un envoi photo : sert à reprendre après une erreur sans recréer le souvenir. */
export type PhotoProgress = { memory?: Sent; attached: string[] };
/** Étape en cours, pour le loader de l'écran : « vocal », ou la photo n sur total. */
export type Step =
  | { kind: "voice" }
  | { kind: "photo"; n: number; total: number }
  | { kind: "retry"; n: number; total: number; attempt: number; of: number };
export type PhotoNote = { text: string } | { voiceUri: string };

async function uploadPhoto(uri: string): Promise<string> {
  const small = await shrink(uri);
  const up = await callTool<Upload & { attachment_path: string }>("request_photo_upload", { filename: `photo.${extOf(small, "jpg")}` });
  await put(small, up);
  if (small !== uri) {
    try { new File(small).delete(); } catch { /* copie temporaire, tant pis */ }
  }
  return up.attachment_path;
}

/**
 * Photos avec une note écrite ou vocale, dans un seul souvenir.
 * - Note écrite : la 1re photo crée le souvenir (add_photo), les suivantes s'y ajoutent (attach_photo).
 * - Note vocale : le vocal part exactement comme un vocal seul (sendVoice, comme le widget) et
 *   devient le souvenir ; toutes les photos y sont jointes (attach_photo).
 * `progress` garde ce qui est déjà parti : un nouvel essai ne recrée pas le souvenir (pas de doublon).
 */
export async function sendPhotos(
  uris: string[],
  note: PhotoNote,
  progress: PhotoProgress = { attached: [] },
  onStep?: (step: Step) => void,
): Promise<Sent> {
  if (!uris.length) throw new Error("Aucune photo");
  for (const [i, uri] of uris.entries()) {
    if (progress.attached.includes(uri)) continue;
    if (!progress.memory && "voiceUri" in note) {
      onStep?.({ kind: "voice" });
      progress.memory = await sendVoice(note.voiceUri);
    }
    onStep?.({ kind: "photo", n: i + 1, total: uris.length });
    let path: string;
    try {
      path = await withRetry(() => uploadPhoto(uri), (attempt) =>
        onStep?.({ kind: "retry", n: i + 1, total: uris.length, attempt, of: MAX_TRIES }));
    } catch (e) {
      throw new SendError(`Photo ${i + 1} sur ${uris.length} pas envoyée : ${(e as Error).message}`);
    }
    if (!progress.memory) {
      progress.memory = await callTool<Sent>("add_photo", { attachment_path: path, caption: "text" in note ? note.text.trim() : "" });
    } else {
      await callTool("attach_photo", { memory_id: progress.memory.id, attachment_path: path });
    }
    progress.attached.push(uri);
  }
  return progress.memory!;
}

/** Texte : un souvenir dont date, personnes, lieux et étiquettes sont déduits. */
export async function sendText(content: string): Promise<Sent> {
  return await callTool<Sent>("add_memory", { content: content.trim(), source: "text", extract: true });
}
