// Point d'entrée : enregistre la tâche d'envoi du widget Android (sans écran), puis lance expo-router.
import { AppRegistry } from "react-native";
import { widgetSendTask } from "./src/widget/sendTask";

AppRegistry.registerHeadlessTask("NeoBrainWidgetSend", () => widgetSendTask);

import "expo-router/entry";
