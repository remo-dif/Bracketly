import { defaultLocale, type Locale } from "./messages.mts";

type AuthMessages = {
  organizer: string;
  login: string;
  discord: string;
  logout: string;
  back: string;
  failed: string;
  unavailable: string;
  logoutFailed: string;
};

const translations = {
  it: {
    organizer: "Area organizzatore",
    login: "Accedi",
    discord: "Accedi con Discord",
    logout: "Esci",
    back: "Torna alla home",
    failed: "Accesso interrotto. Riprova con Discord.",
    unavailable: "L’accesso non è disponibile al momento.",
    logoutFailed: "Non è stato possibile uscire. Riprova.",
  },
  en: {
    organizer: "Organizer area",
    login: "Sign in",
    discord: "Sign in with Discord",
    logout: "Sign out",
    back: "Back to home",
    failed: "Sign-in was interrupted. Try again with Discord.",
    unavailable: "Sign-in is currently unavailable.",
    logoutFailed: "Could not sign out. Try again.",
  },
  fr: {
    organizer: "Espace organisateur",
    login: "Se connecter",
    discord: "Se connecter avec Discord",
    logout: "Se déconnecter",
    back: "Retour à l’accueil",
    failed: "La connexion a été interrompue. Réessayez avec Discord.",
    unavailable: "La connexion est actuellement indisponible.",
    logoutFailed: "La déconnexion a échoué. Réessayez.",
  },
} satisfies Record<Locale, AuthMessages>;

export const authMessages = translations[defaultLocale];
