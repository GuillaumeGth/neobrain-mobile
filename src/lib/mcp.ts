// Appel d'un outil du serveur MCP de NeoBrain (Streamable HTTP sans état, réponses JSON).
import { accessToken } from "./auth";
import { MCP_URL } from "./config";

let nextId = 1;

export class ToolError extends Error {}

/** Délai par outil : la transcription d'un vocal ou une réponse du chat prennent plus de temps. */
const SLOW: Record<string, number> = { add_voice: 150_000, ask: 90_000 };
const DEFAULT_MS = 45_000;

async function post(token: string, name: string, args: Record<string, unknown>) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), SLOW[name] ?? DEFAULT_MS);
  try {
    return await fetchTool(token, name, args, ctrl.signal);
  } catch (e) {
    if (ctrl.signal.aborted) throw new Error("NeoBrain ne répond pas (délai dépassé)");
    throw new Error("Pas de réseau");
  } finally {
    clearTimeout(t);
  }
}

async function fetchTool(token: string, name: string, args: Record<string, unknown>, signal: AbortSignal) {
  return await fetch(MCP_URL, {
    signal,
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method: "tools/call", params: { name, arguments: args } }),
  });
}

/** Appelle un outil et renvoie son résultat (le JSON que l'outil met dans son texte). */
export async function callTool<T = Record<string, unknown>>(name: string, args: Record<string, unknown>): Promise<T> {
  let res = await post(await accessToken(), name, args);
  if (res.status === 401) res = await post(await accessToken(true), name, args);
  if (!res.ok) throw new Error(`NeoBrain a répondu ${res.status}`);
  const json = await res.json();
  if (json.error) throw new Error(json.error.message ?? "Erreur MCP");
  const text: string = json.result?.content?.[0]?.text ?? "";
  if (json.result?.isError) throw new ToolError(text || "L'outil a échoué");
  try {
    return JSON.parse(text) as T;
  } catch {
    return { text } as T;
  }
}
