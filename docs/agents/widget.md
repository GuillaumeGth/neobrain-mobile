# Widget d'accueil

Maquette validée par Guillaume (17 déc. 2026), rangée « Vocal enregistré depuis le widget » :
https://claude.ai/artifact/UbfPq8PPVNkABHSXL1jHTw. Tout changement visible repasse par elle.

## Android : module natif `modules/neobrain-widget/`

Module Expo local (autolinké depuis `modules/`), en Kotlin. Une **barre façon recherche Google**,
4×1 cases, redimensionnable en largeur. La barre a une hauteur fixe de 60 dp, en pilule, centrée dans la
case (sinon elle prend toute la hauteur de la case et ressemble à un rectangle). Le vocal se fait entièrement dans la barre, sans ouvrir
l'appli ; le texte s'écrit dans une carte par-dessus l'accueil (un widget ne peut pas contenir de
champ de texte) ; la photo ouvre l'appli.

| Fichier | Rôle |
|---|---|
| `WidgetStore.kt` | État (`IDLE`, `RECORDING`, `REVIEW`, `PLAYING`, `SENDING`, `SENT`, `FAILED`), connecté ou non, chemin du vocal local, brouillon texte. SharedPreferences, **aucun jeton** |
| `WidgetRenderer.kt` | Construit les RemoteViews de chaque état et les actions des boutons |
| `NeoBrainWidgetProvider.kt` | Le widget (`AppWidgetProvider`) |
| `VoiceService.kt` | Service de premier plan : enregistre (micro, AAC 64 kb/s mono, 15 min au plus) et relit (lecture) |
| `SendService.kt` | Service de premier plan qui lance la tâche JS `NeoBrainWidgetSend` (`src/widget/sendTask.ts`) |
| `TextCardActivity.kt` | Carte texte (activité translucide) : brouillon gardé à l'annulation, micro et caméra gardent le texte |
| `WidgetActionReceiver.kt` | Effacer le vocal, retour au repos |
| `NeoBrainWidgetModule.kt` | Pont JS : `setSignedIn`, `sendDone`, `refresh` (voir `modules/neobrain-widget/index.ts`) |
| `res/layout/nb_widget_*.xml` | Une mise en page par famille d'états ; `nb_text_card.xml` pour la carte |

### Parcours

Au repos, la barre affiche le logo cerveau (`drawable-xxhdpi/nb_ic_logo.png`, tiré de `assets/icon.png`)
et le texte « NeoBrain… » (choix de Guillaume, 20 déc. 2026).

- **Repos** : barre → carte texte ; caméra → `neobrain://photo` ; micro → `VoiceService` (RECORD).
  Si le micro n'est pas encore autorisé, le micro ouvre `neobrain://vocal` (l'appli le demande).
- **Pas connecté** (`setSignedIn(false)`) : tout tap ouvre l'appli.
- **Enregistrement** → Arrêter → **Relecture** : Écouter (lecture, Pause), Recommencer, Effacer,
  Envoyer. Arrêter ne mène **jamais** à l'envoi.
- **Envoyer** → `SendService` → tâche JS (mêmes `sendVoice` / `sendText` que l'appli) → `sendDone`.
  Réussite : le fichier local est effacé, « Vocal envoyé » 3 s, puis repos. Échec : le vocal reste,
  Réessayer ou Effacer.
- Si le processus est tué en cours de route, `WidgetRenderer` retombe sur un état cohérent
  (un vocal enregistré revient en relecture, un envoi interrompu en échec).

### Règles Android à connaître

- Le micro hors de l'appli exige un service de premier plan de type `microphone`, lancé par un tap sur
  le widget (`PendingIntent.getForegroundService`). Android impose une notification : canal
  silencieux `IMPORTANCE_MIN`, sans bouton (Guillaume ne veut pas de notification dessinée).
- La tâche JS sans écran est autorisée même si l'appli est au premier plan (`HeadlessJsTaskConfig`
  avec `allowedInForeground = true`), car la carte texte fait partie de l'appli.
- Pas de SDK Android dans la session cloud : le Kotlin n'est compilé que sur le Mac de Guillaume.

## iOS (plus tard)

Un widget iOS se fait en WidgetKit (Swift), via une extension ajoutée par un config plugin. iOS ne
permet pas d'enregistrer depuis un widget : il ouvrirait l'appli. Installer sur iPhone demande Xcode
et un compte Apple (gratuit : réinstallation tous les 7 jours).
