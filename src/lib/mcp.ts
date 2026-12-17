// Appel d'un outil du serveur MCP de NeoBrain (Streamable HTTP sans état, réponses JSON).
import { accessToken } from "./auth";
import { MCP_URL } from "./config";

let nextId = 1;

export class ToolError extends Error {}

async function post(token: string, name: string, args: Record<string, unknown>) {
  return await fetch(MCP_URL, {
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
