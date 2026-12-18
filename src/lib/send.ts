// Envoi vers NeoBrain. Chaque fonction n'est appelée qu'après un tap sur Envoyer : rien ne part seul.
import { File, UploadType } from "expo-file-system";
import { callTool } from "./mcp";

type Upload = { upload_url: string; headers: Record<string, string> };

async function put(uri: string, u: Upload) {
  const r = await new File(uri).upload(u.upload_url, {
    httpMethod: "PUT",
    uploadType: UploadType.BINARY_CONTENT,
    headers: u.headers,
  });
  if (r.status < 200 || r.status >= 300) throw new Error(`Envoi du fichier refusé (${r.status})`);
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

/** Où en est un envoi photo : sert à reprendre après une erreur sans recréer le souvenir. */
export type PhotoProgress = { memory?: Sent; attached: string[] };
export type PhotoNote = { text: string } | { voiceUri: string };

async function uploadPhoto(uri: string): Promise<string> {
  const up = await callTool<Upload & { attachment_path: string }>("request_photo_upload", { filename: `photo.${extOf(uri, "jpg")}` });
  await put(uri, up);
  return up.attachment_path;
}

/**
 * Photos avec une note écrite ou vocale, dans un seul souvenir.
 * - Note écrite : la 1re photo crée le souvenir (add_photo), les suivantes s'y ajoutent (attach_photo).
 * - Note vocale : le vocal part exactement comme un vocal seul (sendVoice, comme le widget) et
 *   devient le souvenir ; toutes les photos y sont jointes (attach_photo).
 * `progress` garde ce qui est déjà parti : un nouvel essai ne recrée pas le souvenir (pas de doublon).
 */
export async function sendPhotos(uris: string[], note: PhotoNote, progress: PhotoProgress = { attached: [] }): Promise<Sent> {
  if (!uris.length) throw new Error("Aucune photo");
  for (const uri of uris) {
    if (progress.attached.includes(uri)) continue;
    if (!progress.memory && "voiceUri" in note) progress.memory = await sendVoice(note.voiceUri);
    const path = await uploadPhoto(uri);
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
