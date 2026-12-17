// Point d'entrée : enregistre le widget Android avant de lancer expo-router.
import { registerWidgetTaskHandler } from "react-native-android-widget";
import { widgetTaskHandler } from "./src/widget/taskHandler";

registerWidgetTaskHandler(widgetTaskHandler);

import "expo-router/entry";
