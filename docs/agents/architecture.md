# Écrans et parcours

Partage des rôles (décision de Guillaume, 17 déc. 2026) : **l'appli sert à lire le brain**, par un
chat ; **le widget sert à ajouter** (vocal, texte, photo). Pas de graphe sur mobile.

## Écrans (`src/app/`, expo-router)

| Route | Lien profond | Rôle |
|---|---|---|
| `/` (`index.tsx`) | `neobrain://` | Connexion si besoin (fond étoilé, accroche) ; sinon le **chat** avec le brain. Conversation vide : salutation selon l'heure, carte « Il y a un an », pistes à toucher. Pendant la recherche, une constellation s'allume. Réponse : photos des souvenirs cités en mosaïque au-dessus, noms des proches (fiches) mis en avant, sources en cartes qu'on fait défiler (photo, vocal jouable sur place, texte). Paramètres `sent=photo&n=…` : toast « Souvenir ajouté avec n photos » après un envoi photo |
| `/photos` | | Les photos d'une réponse (ou d'un souvenir) en grand, qu'on fait défiler ; la carte du bas ouvre le souvenir. Les photos arrivent par `src/lib/viewer.ts` (adresses trop longues pour l'URL) |
| `/souvenir/[id]` | | Un souvenir ouvert depuis une source : photo en grand en haut (défilement s'il y en a plusieurs, toucher = `/photos`), date en titre, heure de saisie, vocal avec son onde, texte, lieux (vert), personnes (initiale), étiquettes (lavande) |
| `/reglages` | | Effacer la conversation, se déconnecter |
| `/photo` | `neobrain://photo` | Ouvert par l'appareil photo du widget. S'ouvre sur **notre appareil photo** (`CameraCapture`, maquette « Appareil photo avec la galerie dessous », 20 déc. 2026) : viseur `expo-camera`, photos récentes en bande (`expo-media-library/legacy`, 60 dernières), tap = choisir (numéro orange), déclencheur = prendre et rester sur le viseur, « n → » = continuer, icône galerie = toute la galerie (`expo-image-picker`). Puis l'écran « Écran photo, v3 » : la photo prend la place, vignettes et « + » (rouvre l'appareil photo) dessous, puis **une seule barre comme celle du chat** : note, micro, flèche d'envoi ronde (grise sans photo). Note écrite OU vocale (le micro n'apparaît que si la note est vide ; le vocal remplace la barre et garde la flèche). Fermer l'appareil photo sans rien choisir ramène au chat. `KeyboardAvoidingView` (`padding`) pour que le clavier ne cache pas la barre |
| `/vocal` | `neobrain://vocal` | Ouvert par le widget quand le micro n'est pas encore autorisé : demande l'accès, rafraîchit le widget, revient au chat. Plus d'enregistrement dans l'appli |
| `/oauth` | `neobrain://oauth` | Retour de la page de consentement ; redirige vers `/` |

## Le chat (`src/lib/chat.ts`)

**Habillage « constellation »** (maquette validée le 20 déc. 2026, rangée « Refonte de l'appli ») :
couleurs du graphe du site (bleu = vocal, orange = photo, lavande = texte, vert = lieux), titres en
Space Grotesk, texte en Inter (polices embarquées, voir `CLAUDE.md`). Le fond étoilé
(`Constellation`) est tiré au sort de façon déterministe ; il ne scintille pas si le téléphone
demande de réduire les animations. L'onde d'un vocal est dessinée, pas calculée sur le son.

**Pendant que le chat réfléchit** (choix de Guillaume, 21 déc. 2026) : sous la constellation, un mot
farfelu change toutes les 3 s (`ThinkingWords`), en JetBrains Mono, logo à points qui pulse. Liste dans
`src/lib/thinkingWords.ts`, identique à celle du site (`web/src/lib/thinkingWords.ts` de `neobrain`) :
surtout du français autour de la mémoire, ~1 sur 5 en anglais à la Claude. Le site fait passer un reflet
sur le mot ; ici, sa couleur s'éclaire et s'éteint. Les lecteurs d'écran n'entendent que « Je parcours
tes souvenirs… ». La police de Claude est propriétaire, d'où JetBrains Mono (OFL).

- **Photos** : `ask` est appelé avec `media: true` ; chaque citation porte ses `media`. Les adresses
  expirent au bout de 10 min : chaque échange garde l'heure de sa réponse (`at`) et, relu plus tard,
  redemande par `get_memory` les seuls souvenirs qui avaient des médias.
- **« Il y a un an »** : `oneYearAgo()` lit `get_timeline` de J-3 à J+3 l'an dernier, prend le plus
  proche du jour (une photo de préférence), puis `get_memory { media: true }`. Rien s'il n'y a rien.
  Résultat gardé 9 min. Pas de carte en cas d'erreur.
- Non fait par rapport à la maquette, faute de donnée côté serveur : le prénom dans la salutation,
  les souvenirs trouvés qui apparaissent pendant la recherche (`ask` ne diffuse pas), « Souvenirs
  liés » sous un souvenir, le bouton Partager de la photo en grand.

- **Même logique que le chat du site** : l'outil MCP `ask` appelle `ask()` de `brain/ask.ts`
  (recherche, fiches personnes, dates relatives, ton). Seule l'interface est refaite.
- Chaque question part avec les **4 derniers échanges** (`chatHistory`, comme `web/src/lib/ask.ts`)
  et les renvois `[n]` sont retirés (`stripRefs`). Une question n'est **jamais** enregistrée comme
  souvenir.
- La conversation est **gardée entre deux ouvertures** dans `Paths.document/chat.json` (50 derniers
  échanges, aucun jeton). Effacée depuis les réglages et à la déconnexion.
- Une source ouvre `/souvenir/[id]`, qui appelle `get_memory { id, media: true }` : les photos et le
  vocal arrivent par des adresses signées (10 min), lues par `Image` et `expo-audio`.

## Ajouter un souvenir

Tout se fait dans le widget (voir [widget.md](widget.md)) : vocal avec relecture et **aucun envoi
automatique**, carte texte, photo (qui ouvre `/photo`). `/photo` accepte une note en paramètre
(`neobrain://photo?note=…`), envoyée par la carte texte du widget quand on passe à la photo.

Les écrans laissent la place aux barres système (Android bord à bord) avec
`useSafeAreaInsets` (`Screen` dans `src/components/ui.tsx`, et les écrans chat et souvenir).

## Vocal partagé (`src/components/VoiceNote.tsx`)

`useVoiceNote()` et `VoiceBar` : le même parcours que le vocal du widget (enregistrement avec point
rouge, chrono, onde et Arrêter ; relecture avec Écouter, Recommencer, Effacer), mêmes réglages
(AAC mono 64 kb/s) et même limite (`MAX_VOICE_MS` = `WidgetStore.MAX_RECORDING_MS`, 15 min : garder
les deux égales). Le composant n'envoie rien : l'écran appelle `sendVoice` sur Envoyer. Règle de
Guillaume (18 déc. 2026) : un vocal qui accompagne une photo marche comme un vocal envoyé seul.

## Envois (`src/lib/send.ts`)

| Fonction | Outils MCP appelés |
|---|---|
| `sendVoice(uri)` | `request_voice_upload` → PUT du fichier → `add_voice { upload_path, extract: true }` (tâche du widget) |
| `sendPhotos(uris, note, progress)` | note écrite : par photo `request_photo_upload` → PUT ; la 1re `add_photo`, les suivantes `attach_photo`. Note vocale : d'abord `sendVoice` (le même envoi qu'un vocal seul), puis chaque photo en `attach_photo` sur ce souvenir. `progress` garde ce qui est parti pour qu'un nouvel essai ne recrée pas le souvenir |
| `sendText(content)` | `add_memory { content, source: "text", extract: true }` (carte texte du widget) |

**Erreurs et loader (19 déc. 2026, après un envoi bloqué sur la 5e photo)** : chaque PUT est coupé
s'il n'avance plus pendant 30 s (ou au bout de 5 min) via `AbortController` + `onProgress` ; chaque
appel MCP a un délai (`src/lib/mcp.ts` : 45 s, `ask` 90 s, `add_voice` 150 s). Les photos sont
réduites à 1600 px (JPEG 0,8, `expo-image-manipulator`) avant l'envoi. Pendant l'envoi, la barre du
bas devient un loader (« Envoi de la photo n sur N… », barre de progression) ; en cas d'échec, un
message dit quelle photo n'est pas partie et la flèche réessaie sans renvoyer les photos déjà
jointes (`PhotoProgress`).

**Nouvel essai automatique et toasts (20 déc. 2026, maquette « Envoi des photos »)** : l'envoi d'un
fichier photo (adresse signée + PUT) est retenté seul jusqu'à 3 essais en tout (après 2 s puis 5 s),
seulement pour une erreur réseau, un délai ou un 5xx/429 (`withRetry` dans `src/lib/send.ts`).
`add_photo` et `attach_photo` ne sont jamais relancés seuls (doublon possible). Les vignettes déjà
parties portent une coche verte. Toasts (`src/components/Toast.tsx`, pastille sans bouton, 3 s) :
« Réseau lent, nouvel essai (2 sur 3)… », « Pas de réseau », et dans le chat « Souvenir ajouté avec
n photos ». Le vocal envoyé depuis le widget n'a pas encore ce nouvel essai.

Les PUT passent par `File.upload` d'`expo-file-system` (contenu binaire, en-têtes renvoyés par le
serveur). Détails des outils : [neobrain-mcp.md](neobrain-mcp.md).

## Pas encore fait

- File d'attente hors ligne (envoyer plus tard sans réseau).
- Widget iOS (WidgetKit, en Swift) : voir [widget.md](widget.md).
- Poser une question à la voix dans le chat (écarté pour l'instant).
