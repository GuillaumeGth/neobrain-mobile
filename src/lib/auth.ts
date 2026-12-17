// Connexion à NeoBrain par l'OAuth 2.1 du serveur MCP (second-brain, brain/oauth.ts).
// - Inscription dynamique (DCR) une seule fois : client public « NeoBrain mobile », retour neobrain://oauth.
// - Code + PKCE S256 dans le navigateur du téléphone (la page de consentement de l'appli web).
// - Jetons : sbo_ (accès, 1 h, seulement /mcp) et sbr_ (renouvellement, 90 j, tourne à chaque usage).
// Les jetons ne vivent que dans SecureStore (Keystore Android / trousseau iOS), jamais en clair ailleurs.

import * as AuthSession from "expo-auth-session";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { setSignedIn } from "../../modules/neobrain-widget";
import { CLIENT_NAME, MCP_URL, OAUTH, REDIRECT_URI } from "./config";

WebBrowser.maybeCompleteAuthSession();

const K = { client: "nb.client_id", access: "nb.access", accessExp: "nb.access_exp", refresh: "nb.refresh" };

export class NotSignedIn extends Error {
  constructor() {
    super("Connecte-toi à NeoBrain d'abord");
  }
}

async function clientId(): Promise<string> {
  const known = await SecureStore.getItemAsync(K.client);
  if (known) return known;
  const res = await fetch(OAUTH.registrationEndpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_name: CLIENT_NAME,
      redirect_uris: [REDIRECT_URI],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || typeof json.client_id !== "string") {
    throw new Error(json.error_description ?? `Inscription refusée (${res.status})`);
  }
  await SecureStore.setItemAsync(K.client, json.client_id);
  return json.client_id;
}

type Tokens = { access_token: string; refresh_token: string; expires_in: number };

async function save(t: Tokens) {
  await SecureStore.setItemAsync(K.access, t.access_token);
  await SecureStore.setItemAsync(K.accessExp, String(Date.now() + (t.expires_in - 60) * 1000));
  await SecureStore.setItemAsync(K.refresh, t.refresh_token);
  setSignedIn(true);
}

async function tokenRequest(form: Record<string, string>): Promise<Tokens> {
  const res = await fetch(OAUTH.tokenEndpoint, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(form).toString(),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || typeof json.access_token !== "string") {
    const err = new Error(json.error_description ?? `Jeton refusé (${res.status})`);
    (err as Error & { code?: string }).code = json.error;
    throw err;
  }
  return json as Tokens;
}

/** Ouvre la page de consentement de NeoBrain. Renvoie false si l'utilisateur a annulé. */
export async function signIn(): Promise<boolean> {
  const id = await clientId();
  const request = new AuthSession.AuthRequest({
    clientId: id,
    redirectUri: REDIRECT_URI,
    scopes: ["mcp"],
    usePKCE: true,
    extraParams: { resource: MCP_URL },
  });
  const result = await request.promptAsync({
    authorizationEndpoint: OAUTH.authorizationEndpoint,
  });
  if (result.type !== "success") {
    if (result.type === "error") throw new Error(result.params.error_description ?? "Connexion refusée");
    return false;
  }
  const tokens = await tokenRequest({
    grant_type: "authorization_code",
    code: result.params.code,
    redirect_uri: REDIRECT_URI,
    client_id: id,
    code_verifier: request.codeVerifier ?? "",
    resource: MCP_URL,
  });
  await save(tokens);
  return true;
}

export async function isSignedIn(): Promise<boolean> {
  return !!(await SecureStore.getItemAsync(K.refresh));
}

let refreshing: Promise<string> | null = null;

/** Renouvelle l'accès (une seule fois à la fois : le jeton de renouvellement tourne). */
function refresh(): Promise<string> {
  refreshing ??= (async () => {
    try {
      const r = await SecureStore.getItemAsync(K.refresh);
      const id = await SecureStore.getItemAsync(K.client);
      if (!r || !id) throw new NotSignedIn();
      try {
        const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: r, client_id: id, resource: MCP_URL });
        await save(t);
        return t.access_token;
      } catch (e) {
        if ((e as { code?: string }).code === "invalid_grant") {
          await signOutLocal();
          throw new NotSignedIn();
        }
        throw e;
      }
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Jeton d'accès valide ; force = le serveur vient de le refuser. */
export async function accessToken(force = false): Promise<string> {
  if (!force) {
    const a = await SecureStore.getItemAsync(K.access);
    const exp = Number(await SecureStore.getItemAsync(K.accessExp));
    if (a && exp > Date.now()) return a;
  }
  return await refresh();
}

async function signOutLocal() {
  await SecureStore.deleteItemAsync(K.access);
  await SecureStore.deleteItemAsync(K.accessExp);
  await SecureStore.deleteItemAsync(K.refresh);
  setSignedIn(false);
}

/** Révoque l'accès côté serveur (au mieux) puis l'efface du téléphone. */
export async function signOut() {
  const r = await SecureStore.getItemAsync(K.refresh);
  const id = await SecureStore.getItemAsync(K.client);
  if (r && id) {
    await fetch(OAUTH.revocationEndpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: r, client_id: id }).toString(),
    }).catch(() => undefined);
  }
  await signOutLocal();
}
