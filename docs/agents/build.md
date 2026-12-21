# Construire et installer

Pas de store, pas d'EAS : Guillaume installe l'appli sur son téléphone depuis son Mac, avec
Android Studio (SDK Android et JDK fournis).

## Première fois

```bash
git clone https://github.com/NeoBrainOrg/neobrain-mobile && cd neobrain-mobile
npm ci
# Téléphone branché en USB, « Débogage USB » activé (Options pour les développeurs)
npx expo run:android
```

`expo run:android` génère `android/` (prebuild), compile avec Gradle et installe une **version de
développement** : elle a besoin du serveur Metro lancé sur le Mac (`npx expo start`).

## Version autonome (APK sans Mac)

```bash
npx expo run:android --variant release
```

L'APK de release est signé avec la clé de debug générée : suffisant pour un usage personnel. Ne
committe jamais de keystore (`*.jks`, `*.keystore` sont ignorés).

## Après un changement

- Code JS/TS seulement : rechargement à chaud en dev ; rebuild pour la release.
- `app.json`, plugin, dépendance native : `npx expo prebuild --clean` puis `npx expo run:android`.
  Exemple : les polices Inter, Space Grotesk (plugin `expo-font`, 20 déc. 2026) et JetBrains Mono (21 déc.) ne sont dans l’APK qu’après ce prebuild ; sans lui, l’appli retombe sur la police système.

## Vérifications avant une PR

```bash
npx tsc --noEmit
```

## Dans la session cloud de Claude

`api.expo.dev` est bloqué : `EXPO_OFFLINE=1 npx expo install …`. `EXPO_OFFLINE=1 CI=1 npx expo
prebuild --platform android --no-install` permet de vérifier que les plugins s'appliquent (supprime
ensuite `android/`). On ne peut pas compiler l'APK ici (pas de SDK Android).
