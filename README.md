# NeoBrain mobile

Appli mobile de [NeoBrain](https://github.com/GuillaumeGth/second-brain). **L'appli sert à lire**
ton second cerveau, par un chat ; **le widget sert à ajouter** un souvenir **vocal**, **photo** ou
**texte**, depuis une barre sur l'écran d'accueil Android.

- **Chat** : le même que sur le site (mêmes réponses, mêmes fiches personnes, « hier », « la semaine
  dernière »…). Les sources sont repliées sous la réponse ; une source ouvre le souvenir (vocal à
  écouter, photos). La conversation est gardée entre deux ouvertures ; on l'efface dans les réglages.

- **Vocal** : le micro du widget enregistre directement depuis l'accueil, sans ouvrir l'appli.
  « Arrêter » passe la barre en relecture : écouter, Recommencer, Effacer ou Envoyer. Rien ne part
  sans Envoyer.
- **Photo** : un appareil photo avec tes photos récentes juste dessous (un tap pour en choisir), ou toute la galerie, jusqu'à 10 photos et une note écrite ou vocale (le vocal se
  relit comme dans le widget, puis part avec les photos dans un seul souvenir). Si le réseau coupe, l'appli réessaie seule
  (3 essais), sans jamais renvoyer une photo déjà partie.
- **Texte** : taper dans la barre ouvre une carte par-dessus l'accueil ; le brouillon est gardé si
  on annule.

Première fois : ouvrir l'appli pour se connecter, puis toucher le micro du widget (il ouvre l'appli
une fois pour demander l'accès au micro).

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
