import { defaultLocale, type Locale } from "./messages.mts";

type AuthMessages = {
  organizer: string;
  login: string;
  loginPurpose: string;
  nextRound: string;
  round: string;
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
    loginPurpose: "Accedi per pubblicare e gestire i tuoi tornei.",
    nextRound: "Il prossimo",
    round: "round.",
    discord: "Accedi con Discord",
    logout: "Esci",
    back: "Torna ai tornei",
    failed: "Accesso interrotto. Riprova con Discord.",
    unavailable: "L’accesso non è disponibile al momento.",
    logoutFailed: "Non è stato possibile uscire. Riprova.",
  },
  en: {
    organizer: "Organizer area",
    login: "Sign in",
    loginPurpose: "Sign in to publish and manage your tournaments.",
    nextRound: "The next",
    round: "round.",
    discord: "Sign in with Discord",
    logout: "Sign out",
    back: "Back to tournaments",
    failed: "Sign-in was interrupted. Try again with Discord.",
    unavailable: "Sign-in is currently unavailable.",
    logoutFailed: "Could not sign out. Try again.",
  },
  fr: {
    organizer: "Espace organisateur",
    login: "Se connecter",
    loginPurpose: "Connectez-vous pour publier et gérer vos tournois.",
    nextRound: "Le prochain",
    round: "round.",
    discord: "Se connecter avec Discord",
    logout: "Se déconnecter",
    back: "Retour aux tournois",
    failed: "La connexion a été interrompue. Réessayez avec Discord.",
    unavailable: "La connexion est actuellement indisponible.",
    logoutFailed: "La déconnexion a échoué. Réessayez.",
  },
} satisfies Record<Locale, AuthMessages>;

export const authMessages = translations[defaultLocale];

export function getAuthMessages(locale: Locale) {
  return translations[locale];
}
