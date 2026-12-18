# Écrans et parcours

L'appli n'a que de la **saisie** : pas de lecture des souvenirs, pas de recherche (c'est le rôle de
l'appli web et du chat).

## Écrans (`src/app/`, expo-router)

| Route | Lien profond | Rôle |
|---|---|---|
| `/` (`index.tsx`) | `neobrain://` | Connexion à NeoBrain si besoin ; sinon une barre comme le widget (texte, photo, vocal), la confirmation « envoyé » (paramètre `sent`) et la déconnexion |
| `/vocal` | `neobrain://vocal` | Lance l'enregistrement dès l'ouverture (mono, 64 kb/s). « Arrêter » ouvre la **relecture** |
| `/photo` | `neobrain://photo` | Ouvre l'appareil photo à l'ouverture ; galerie possible, jusqu'à 10 photos, une note facultative |
| `/texte` | `neobrain://texte` | Champ multiligne avec le clavier ouvert ; raccourcis vers micro et photo |
| `/oauth` | `neobrain://oauth` | Retour de la page de consentement ; redirige vers `/` |

## Le vocal, étape par étape

1. Enregistrement (`expo-audio`, `useAudioRecorder`). L'enregistrement continue écran verrouillé
   (`allowsBackgroundRecording`, plugin `enableBackgroundRecording`).
2. **Arrêter** → écran de relecture : lecture du vocal, **Recommencer** (efface et relance),
   **Effacer** (supprime le fichier et revient), **Envoyer à NeoBrain**.
3. Seul **Envoyer** appelle `sendVoice` (`src/lib/send.ts`). En cas d'erreur, le fichier local est
   gardé pour réessayer ; après un envoi réussi, il est supprimé.

Cette relecture est une décision de Guillaume (17 déc. 2026) : **aucun envoi automatique**.
Le widget fait le même parcours sans ouvrir l'appli (voir [widget.md](widget.md)) ; l'écran
`/vocal` reste pour l'appli et pour demander l'accès au micro la première fois.

`/photo` accepte une note en paramètre (`neobrain://photo?note=…`), envoyée par la carte texte du
widget quand on passe à la photo.

Les écrans laissent la place aux barres système (Android bord à bord) avec
`useSafeAreaInsets` (`Screen` dans `src/components/ui.tsx`, et `texte.tsx`).

## Envois (`src/lib/send.ts`)

| Fonction | Outils MCP appelés |
|---|---|
| `sendVoice(uri)` | `request_voice_upload` → PUT du fichier → `add_voice { upload_path, extract: true }` |
| `sendPhotos(uris, note)` | par photo `request_photo_upload` → PUT ; la 1re `add_photo`, les suivantes `attach_photo` |
| `sendText(content)` | `add_memory { content, source: "text", extract: true }` |

Les PUT passent par `File.upload` d'`expo-file-system` (contenu binaire, en-têtes renvoyés par le
serveur). Détails des outils : [neobrain-mcp.md](neobrain-mcp.md).

## Pas encore fait

- File d'attente hors ligne (envoyer plus tard sans réseau).
- Widget iOS (WidgetKit, en Swift) : voir [widget.md](widget.md).
- Brouillon texte côté appli (seule la carte du widget garde un brouillon).
