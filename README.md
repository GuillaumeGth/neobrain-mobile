# NeoBrain mobile

Appli mobile de [NeoBrain](https://github.com/NeoBrainOrg/neobrain). **L'appli sert à lire**
ton second cerveau, par un chat ; **le widget sert à ajouter** un souvenir **vocal**, **photo** ou
**texte**, depuis une barre sur l'écran d'accueil Android.

- **Chat** : le même que sur le site (mêmes réponses, mêmes fiches personnes, « hier », « la semaine
  dernière »…), dans un habillage « constellation » (fond étoilé du graphe, titres en Space Grotesk).
  L'accueil propose un souvenir « Il y a un an » et des pistes (Ma semaine, Mes photos du mois…).
  Pendant la recherche, une constellation s'allume et des mots farfelus défilent (« Gamberge… »,
  « Madeleinise… », parfois « Pondering… »), un toutes les 3 s. Les **photos** des souvenirs cités s'affichent
  au-dessus de la réponse (toucher = plein écran), les sources sont des cartes qu'on fait défiler
  (photo, vocal à écouter, texte) ; une carte ouvre le souvenir (photo en grand, vocal avec son onde,
  lieux, personnes, étiquettes). La conversation est gardée entre deux ouvertures ; on l'efface dans
  les réglages.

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
