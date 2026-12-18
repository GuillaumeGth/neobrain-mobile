# NeoBrain mobile

Appli de saisie rapide pour [NeoBrain](https://github.com/GuillaumeGth/second-brain) : un widget
d'accueil Android en forme de barre pour ajouter un souvenir **vocal**, **photo** ou **texte**.

- **Vocal** : le micro du widget enregistre directement depuis l'accueil, sans ouvrir l'appli.
  « Arrêter » passe la barre en relecture : écouter, Recommencer, Effacer ou Envoyer. Rien ne part
  sans Envoyer.
- **Photo** : appareil photo ou galerie, jusqu'à 10 photos et une note.
- **Texte** : taper dans la barre ouvre une carte par-dessus l'accueil ; le brouillon est gardé si
  on annule.

Première fois : ouvrir l'appli pour se connecter, puis autoriser le micro (un premier vocal depuis
l'appli le demande).

Connexion par OAuth au MCP de NeoBrain ; les jetons restent dans le coffre du téléphone.

## Installer (Android)

Il faut Android Studio sur le Mac et le téléphone branché en USB avec le débogage USB activé.

```bash
npm ci
npx expo run:android                      # version de développement
npx expo run:android --variant release    # APK autonome
```

Puis appui long sur l'écran d'accueil → Widgets → NeoBrain.

Détails : [docs/agents/build.md](docs/agents/build.md). Consignes pour les agents : [CLAUDE.md](CLAUDE.md).
