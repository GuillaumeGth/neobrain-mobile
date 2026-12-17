# Widget d'accueil

## Android (`src/widget/`)

Bibliothèque : `react-native-android-widget`. Forme choisie par Guillaume (maquette, variante B) :
une **barre façon recherche Google**, 4×1 cases, redimensionnable en largeur.

- Logo NeoBrain + « Un souvenir… » : ouvre `neobrain://texte`.
- Caméra (orange) : ouvre `neobrain://photo`.
- Micro (rond bleu clair) : ouvre `neobrain://vocal`, qui démarre l'enregistrement.

Le widget **n'envoie jamais rien** : il ouvre un écran de l'appli, où l'utilisateur relit et appuie
sur Envoyer.

### Fonctionnement

- `index.ts` appelle `registerWidgetTaskHandler(widgetTaskHandler)` **avant**
  `import "expo-router/entry"`.
- `taskHandler.tsx` rend `BarWidget` sur `WIDGET_ADDED`, `WIDGET_UPDATE`, `WIDGET_RESIZED`. Les clics
  sont des `OPEN_URI` traités par Android : pas de code à exécuter au clic.
- Les composants autorisés sont ceux de la bibliothèque (`FlexWidget`, `TextWidget`, `SvgWidget`…),
  pas ceux de React Native. Pas de hooks, d'état ni de réseau dans le widget.
- Déclaration dans `app.json` (plugin `react-native-android-widget`) : nom `NeoBrainBar` (doit
  correspondre à la clé de `WIDGETS`), `minWidth 250dp`, `minHeight 40dp`, aperçu
  `assets/widget-preview.png`. Après un changement : `npx expo prebuild --clean`.
- Couleurs : celles de l'appli (`src/lib/theme.ts`), fond `#0b0d1f`.

## iOS (plus tard)

Un widget iOS se fait en WidgetKit (Swift), via une extension ajoutée par un config plugin. Même
principe : des liens `neobrain://…` qui ouvrent l'appli. Installer sur iPhone demande Xcode et un
compte Apple (gratuit : réinstallation tous les 7 jours).
