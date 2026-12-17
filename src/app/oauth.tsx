// Retour de la page de consentement (neobrain://oauth) : expo-auth-session le traite, on revient à l'accueil.
import { Redirect } from "expo-router";

export default function OAuthReturn() {
  return <Redirect href="/" />;
}
