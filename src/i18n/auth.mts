import { defaultLocale, type Locale } from "./messages.mts";

type AuthMessages = {
  organizer: string;
  login: string;
  loginPurpose: string;
  nextRound: string;
  round: string;
  discord: string;
  signingIn: string;
  logout: string;
  back: string;
  failed: string;
  unavailable: string;
  logoutFailed: string;
  sessionExpired: string;
  organizerUnavailable: string;
  organizerMissing: string;
  retryOrganizer: string;
};

const translations = {
  it: {
    organizer: "Area organizzatore",
    login: "Accedi",
    loginPurpose: "Accedi per pubblicare i tuoi tornei e misurare le iscrizioni generate da Bracketly.",
    nextRound: "Il prossimo",
    round: "round.",
    discord: "Accedi con Discord",
    signingIn: "Accesso in corso…",
    logout: "Esci",
    back: "Torna ai tornei",
    failed: "Accesso interrotto. Riprova con Discord.",
    unavailable: "L’accesso non è disponibile al momento.",
    sessionExpired: "La sessione è scaduta. Accedi di nuovo con Discord.",
    organizerUnavailable: "L’area organizzatore è temporaneamente indisponibile. Riprova tra poco.",
    organizerMissing: "Il profilo organizzatore non è disponibile. Accedi con Discord per configurarlo.",
    retryOrganizer: "Riprova",
    logoutFailed: "Non è stato possibile uscire. Riprova.",
  },
  en: {
    organizer: "Organizer area",
    login: "Sign in",
    loginPurpose: "Sign in to publish tournaments and see how many registrations Bracketly brings.",
    nextRound: "The next",
    round: "round.",
    discord: "Sign in with Discord",
    signingIn: "Signing in…",
    logout: "Sign out",
    back: "Back to tournaments",
    failed: "Sign-in was interrupted. Try again with Discord.",
    unavailable: "Sign-in is currently unavailable.",
    sessionExpired: "Your session has expired. Sign in with Discord again.",
    organizerUnavailable: "The organizer area is temporarily unavailable. Try again shortly.",
    organizerMissing: "Your organizer profile is missing. Sign in with Discord to set it up.",
    retryOrganizer: "Try again",
    logoutFailed: "Could not sign out. Try again.",
  },
  fr: {
    organizer: "Espace organisateur",
    login: "Se connecter",
    loginPurpose: "Connectez-vous pour publier et gérer vos tournois.",
    nextRound: "Le prochain",
    round: "round.",
    discord: "Se connecter avec Discord",
    signingIn: "Connexion en cours…",
    logout: "Se déconnecter",
    back: "Retour aux tournois",
    failed: "La connexion a été interrompue. Réessayez avec Discord.",
    unavailable: "La connexion est actuellement indisponible.",
    sessionExpired: "Votre session a expiré. Reconnectez-vous avec Discord.",
    organizerUnavailable: "L’espace organisateur est temporairement indisponible. Réessayez dans un instant.",
    organizerMissing: "Votre profil organisateur est manquant. Connectez-vous avec Discord pour le configurer.",
    retryOrganizer: "Réessayer",
    logoutFailed: "La déconnexion a échoué. Réessayez.",
  },
} satisfies Record<Locale, AuthMessages>;

export const authMessages = translations[defaultLocale];

export function getAuthMessages(locale: Locale) {
  return translations[locale];
}
