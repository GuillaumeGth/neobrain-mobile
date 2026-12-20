// Chat avec le brain : la même logique que le chat du site (outil MCP `ask`, qui appelle
// brain/ask.ts). Seule l'interface est propre au mobile. Une question n'est jamais enregistrée
// comme souvenir. La conversation est gardée sur le téléphone (fichier de l'appli, jamais de jeton).
import { File, Paths } from "expo-file-system";
import { callTool } from "./mcp";

export type AskCitation = {
  n: number;
  memory_id: string;
  occurred_at: string | null;
  created_at: string;
  excerpt: string;
  /** voice, photo, text, whatsapp… (brain avec la PR 45 de second-brain). */
  source?: string;
  /** Photos et vocal du souvenir (adresses signées 10 min), avec `ask { media: true }`. */
  media?: Media[];
};
export type AskFiche = { f: number; person_id: string; name: string };
export type AskResult = {
  answer: string;
  citations: AskCitation[];
  sources: string[];
  fiches?: AskFiche[];
  insufficient: boolean;
};
/** `at` : quand la réponse est arrivée (les adresses des médias expirent au bout de 10 min). */
export type Turn = { id: string; question: string; result?: AskResult; error?: string; at?: number };

/** Retire les renvois [n] du texte (même règle que stripRefs de brain/ask.ts et du site). */
export function stripRefs(text: string): string {
  return text.replace(/[ \t\u00a0]*\[\d{1,2}\](?:[ \t\u00a0]*\[\d{1,2}\])*/g, "").trim();
}

/** Échanges envoyés avec la prochaine question : les 4 derniers qui ont une réponse (comme le site). */
export function chatHistory(turns: Turn[], max = 4): { question: string; answer: string }[] {
  return turns
    .filter((t) => t.question.trim() && t.result)
    .slice(-max)
    .map((t) => ({ question: t.question.trim().slice(0, 2000), answer: stripRefs(t.result!.answer).slice(0, 4000) }));
}

export async function askBrain(question: string, before: Turn[]): Promise<AskResult> {
  // media: true → les photos et le vocal des souvenirs cités, pour les afficher sous la réponse.
  const r = await callTool<AskResult>("ask", { question: question.trim(), history: chatHistory(before), media: true });
  return { ...r, answer: stripRefs(r.answer ?? ""), citations: r.citations ?? [], sources: r.sources ?? [] };
}

// --- Conversation gardée entre deux ouvertures -------------------------------------------------

const MAX_KEPT = 50;
const file = () => new File(Paths.document, "chat.json");

export async function loadTurns(): Promise<Turn[]> {
  try {
    const f = file();
    if (!f.exists) return [];
    const data = JSON.parse(await f.text());
    return Array.isArray(data) ? (data as Turn[]).filter((t) => t && typeof t.question === "string") : [];
  } catch {
    return [];
  }
}

export function saveTurns(turns: Turn[]) {
  try {
    file().write(JSON.stringify(turns.filter((t) => t.result).slice(-MAX_KEPT)));
  } catch {
    // pas grave : la conversation repartira de zéro à la prochaine ouverture
  }
}

export function clearTurns() {
  try {
    const f = file();
    if (f.exists) f.delete();
  } catch {
    // déjà effacée
  }
}

// --- Souvenir ouvert depuis une source ---------------------------------------------------------

export type Media = { path: string; kind: "audio" | "image" | "file"; url: string; expires_in_s: number };
export type Memory = {
  id: string;
  content: string;
  source: string;
  occurred_at: string | null;
  created_at: string;
  people?: string[] | null;
  places?: string[] | null;
  tags?: string[] | null;
  shared?: boolean;
  media?: Media[];
};

export async function getMemory(id: string): Promise<Memory> {
  return await callTool<Memory>("get_memory", { id, media: true });
}

/** Genre d'un souvenir pour ses cartes : vocal, photo ou texte. */
export function memoryKind(source: string | undefined, media: Media[] | undefined): "voice" | "photo" | "text" {
  if (source === "voice" || media?.some((m) => m.kind === "audio")) return "voice";
  if (source === "photo" || media?.some((m) => m.kind === "image")) return "photo";
  return "text";
}

/** Durée de validité des adresses signées, avec une marge. */
export const MEDIA_TTL_MS = 9 * 60_000;

/** Souvenirs de l'an dernier autour d'aujourd'hui (carte « Il y a un an » de l'accueil). */
export type TimelineMemory = {
  id: string;
  content: string;
  source: string;
  occurred_at: string | null;
  created_at: string;
  attachment_path?: string | null;
  metadata?: { attachments?: unknown[] } | null;
  places?: string[] | null;
};

function isoDay(d: Date): string {
  return d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }); // AAAA-MM-JJ
}

/**
 * Le souvenir à montrer « il y a un an » : `get_timeline` sur l'an dernier, de J-3 à J+3, le plus
 * proche du jour, une photo de préférence. Puis `get_memory { media: true }` pour ses photos.
 * Rien (null) s'il n'y a aucun souvenir ces jours-là.
 */
export async function oneYearAgo(now = new Date()): Promise<{ memory: Memory; photos: Media[] } | null> {
  const day = new Date(now);
  day.setFullYear(day.getFullYear() - 1);
  const from = new Date(day.getTime() - 3 * 86_400_000);
  const to = new Date(day.getTime() + 3 * 86_400_000);
  const r = await callTool<{ memories?: TimelineMemory[] }>("get_timeline", { from: isoDay(from), to: isoDay(to), limit: 100 });
  const list = (r.memories ?? []).filter((m) => m && m.id && (m.content ?? "").trim());
  if (list.length === 0) return null;
  const hasPhoto = (m: TimelineMemory) => m.source === "photo" || /\.(jpe?g|png|webp|heic|heif)$/i.test(m.attachment_path ?? "") ||
    (Array.isArray(m.metadata?.attachments) && m.metadata!.attachments!.length > 0);
  const gap = (m: TimelineMemory) => Math.abs(new Date(m.occurred_at ?? m.created_at).getTime() - day.getTime());
  const best = [...list].sort((a, b) => Number(hasPhoto(b)) - Number(hasPhoto(a)) || gap(a) - gap(b))[0];
  const memory = await getMemory(best.id);
  return { memory, photos: (memory.media ?? []).filter((m) => m.kind === "image") };
}

// --- Dates en français, heure de Paris ----------------------------------------------------------

export function frDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
}

export function frTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
}
