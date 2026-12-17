// Adresses de NeoBrain. Rien de secret ici : l'appli s'authentifie par OAuth (PKCE, client public).
export const SUPABASE_URL = "https://byblouvvkoxckmhnkfey.supabase.co";
export const BRAIN_URL = `${SUPABASE_URL}/functions/v1/brain`;
export const MCP_URL = `${BRAIN_URL}/mcp`;

export const OAUTH = {
  authorizationEndpoint: `${BRAIN_URL}/oauth/authorize`,
  tokenEndpoint: `${BRAIN_URL}/oauth/token`,
  registrationEndpoint: `${BRAIN_URL}/oauth/register`,
  revocationEndpoint: `${BRAIN_URL}/oauth/revoke`,
};

/** Schéma des liens profonds (widget, retour OAuth). Voir app.json. */
export const SCHEME = "neobrain";
export const REDIRECT_URI = `${SCHEME}://oauth`;
export const CLIENT_NAME = "NeoBrain mobile";
