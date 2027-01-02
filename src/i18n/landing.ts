import type { CatalogLocale } from "./routing";

const italian = {
  about: "Scopri Bracketly",
  title: "Il prossimo round è qui.",
  lead: "Il prossimo round",
  accent: "è qui.",
  kicker: "Tornei di picchiaduro",
  description: "Trova tornei online e dal vivo. Se organizzi, pubblica il tuo evento e scopri quanti iscritti arrivano da Bracketly.",
  browse: "Trova un torneo",
  organize: "Area organizzatori",
  skip: "Vai al contenuto",
  players: "Per chi gioca",
  playerTitle: "Scegli dove giocare.",
  playerDetails: "Filtra i tornei per gioco, paese, formato e data. Puoi consultare il catalogo senza accedere e iscriverti sul sito dell’organizzatore.",
  organizers: "Per chi organizza",
  organizerTitle: "Fai conoscere il tuo torneo.",
  organizerDetails: "Accedi con Discord, pubblica il torneo e segui visite e clic. Dopo l’evento puoi dichiarare quanti iscritti sono arrivati da Bracketly.",
};

const english: typeof italian = {
  about: "About Bracketly",
  title: "Your next round starts here.",
  lead: "Your next round",
  accent: "starts here.",
  kicker: "Fighting game tournaments",
  description: "Find online and in-person tournaments. If you organize events, publish yours and see how many registrations came through Bracketly.",
  browse: "Find a tournament",
  organize: "Organizer area",
  skip: "Skip to content",
  players: "For players",
  playerTitle: "Find your next match.",
  playerDetails: "Filter tournaments by game, country, format, and date. Browse without signing in and register on the organizer’s website.",
  organizers: "For organizers",
  organizerTitle: "Get your tournament seen.",
  organizerDetails: "Sign in with Discord, publish your tournament, and see views and clicks. After the event, report how many registrations came through Bracketly.",
};

export function getLandingCopy(locale: CatalogLocale) {
  return locale === "en" ? english : italian;
}
