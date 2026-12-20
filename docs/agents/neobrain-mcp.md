# Connexion OAuth et outils MCP de NeoBrain

Le serveur est la fonction Supabase `brain` du dépôt `NeoBrainOrg/neobrain` (ex-`second-brain`)
(doc serveur : `docs/agents/oauth-mcp.md` et `architecture.md` de ce dépôt). Adresses dans
`src/lib/config.ts` (rien de secret).

## Connexion (`src/lib/auth.ts`)

1. **Inscription du client (DCR)** une seule fois : `POST /oauth/register` avec
   `redirect_uris: ["neobrain://oauth"]` et `token_endpoint_auth_method: "none"`. Le `client_id`
   est gardé dans SecureStore (`nb.client_id`).
2. **Autorisation** : `expo-auth-session` ouvre `/oauth/authorize` (PKCE S256, `scope=mcp`,
   `resource` = URL du MCP). L'utilisateur se connecte et consent sur l'appli web. La page de
   consentement signale que l'adresse de retour n'est pas celle de Claude : c'est normal.
3. **Échange du code** : `POST /oauth/token` (`code_verifier`, `resource`).
4. **Jetons** dans SecureStore uniquement : `nb.access` (`sbo_`, 1 h), `nb.access_exp`,
   `nb.refresh` (`sbr_`, 90 jours, **tourne à chaque usage** : toujours enregistrer le nouveau).
5. Renouvellement « un seul à la fois » (single-flight). `invalid_grant` → déconnexion locale et
   retour à l'écran de connexion. Réutiliser un ancien `sbr_` révoque toute la famille côté serveur.
6. Déconnexion : `POST /oauth/revoke`, puis effacement local.

## Appels MCP (`src/lib/mcp.ts`)

`POST <MCP_URL>` en JSON-RPC `tools/call`, avec `Authorization: Bearer sbo_…`. Le serveur est sans
état : pas besoin d'`initialize`. La réponse utile est le JSON dans `result.content[0].text` ;
`isError: true` → `ToolError`. Un 401 déclenche un renouvellement forcé et un seul nouvel essai.

**Les jetons `sbo_` ne valent que pour `/mcp`** (403 ailleurs) : n'appelle aucune autre route.

## Outils utilisés

| Outil | Entrée | Sortie utile |
|---|---|---|
| `request_voice_upload` | `{ filename }` | `upload_path`, `upload_url`, `headers`, `max_bytes` (25 Mo) |
| `add_voice` | `{ upload_path, extract?, occurred_at?, language? }` | `id`, `transcript` ; `already_added: true` si déjà fait |
| `request_photo_upload` | `{ filename }` | `attachment_path`, `upload_url`, `headers` |
| `add_photo` | `{ attachment_path, caption }` | `id` du souvenir |
| `attach_photo` | `{ memory_id, attachment_path }` | photo ajoutée au souvenir |
| `add_memory` | `{ content, source: "text", extract: true }` | `id` |
| `ask` | `{ question, history?, media: true }` (≤ 6 échanges `{question, answer}`, l'appli en envoie 4) | `answer`, `citations[{ n, memory_id, occurred_at, created_at, excerpt, source, media }]`, `fiches`, `insufficient`. `source` et `media` (photos et vocal du souvenir, adresses signées 10 min) viennent de la PR 45 de `second-brain` |
| `get_timeline` | `{ from, to, limit }` (dates `AAAA-MM-JJ`) | `memories[]` de la période (avec `attachment_path`, `metadata`) : carte « Il y a un an » de l'accueil (de J-3 à J+3 l'an dernier, une photo de préférence) |
| `get_memory` | `{ id, media: true }` | le souvenir, plus `media[{ path, kind: "audio" \| "image" \| "file", url, expires_in_s }]` (adresses de lecture signées, 10 min) |

Les URL d'envoi sont signées et expirent vite : demande-les juste avant le PUT, jamais à l'avance.

Les adresses de lecture de `get_memory` expirent aussi : redemande le souvenir plutôt que de les garder.

Si un outil manque (« Unknown tool »), ou si `get_memory` ne renvoie pas `media`, la fonction
`brain` déployée est plus ancienne que la PR 37 (outils vocaux) ou la PR 38 (`ask`, médias) de
`neobrain` : il faut la redéployer, avec l'accord de Guillaume.
