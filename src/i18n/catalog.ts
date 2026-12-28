export const catalogCopy = {
  titleAccent: "tornei",
  titleLead: "Prossimi",
  navigation: "Navigazione principale",
  navTournaments: "Tornei",
  activeFilters: "Filtri attivi",
  removeFilter: (filter: string, value: string) => `Rimuovi filtro ${filter}: ${value}`,
  registerFor: (title: string) => `Iscriviti: ${title}`,
  filters: "Filtra i tornei",
  game: "Gioco",
  country: "Paese",
  format: "Formato",
  date: "Data dell’evento",
  all: "Tutti",
  apply: "Applica filtri",
  reset: "Azzera filtri",
  unavailable: "Il catalogo non è disponibile al momento.",
  retry: "Riprova",
  empty: "Non ci sono ancora tornei in programma.",
  noMatches: "Nessun torneo corrisponde ai filtri.",
  noPage: "Non ci sono tornei in questa pagina.",
  back: "Pagina precedente",
  next: "Pagina successiva",
  first: "Prima pagina",
  pagination: "Pagine dei tornei",
  online: "Online",
  register: "Iscriviti",
  backToCatalog: "Torna ai tornei",
  eventNotFound: "Evento non disponibile",
  eventUnavailable: "Non è stato possibile caricare l’evento.",
  eventDetails: "Dettagli torneo",
  eventCapacity: "Capienza",
  join: "Partecipa",
  externalRegistration: "L’iscrizione si completa su un sito esterno.",
  eventLink: "Link all’evento",
  copy: "Copia link",
  copied: "Link copiato.",
  copyFailed: "Puoi copiare il link dal campo qui sopra.",
  in_person: "Dal vivo",
  capacity: (count: number) => count === 1 ? "1 posto" : `${count.toLocaleString("it")} posti`,
};

export type CatalogLocale = "it" | "en";

const englishCopy: typeof catalogCopy = {
  titleAccent: "tournaments", titleLead: "Upcoming",
  navigation: "Main navigation", navTournaments: "Tournaments",
  activeFilters: "Active filters",
  removeFilter: (filter, value) => `Remove filter ${filter}: ${value}`,
  registerFor: (title) => `Register: ${title}`,
  filters: "Filter tournaments", game: "Game", country: "Country",
  format: "Format", date: "Event date", all: "All",
  apply: "Apply filters", reset: "Reset filters",
  unavailable: "The catalog is currently unavailable.", retry: "Try again",
  empty: "No upcoming tournaments yet.", noMatches: "No tournaments match your filters.",
  noPage: "There are no tournaments on this page.",
  back: "Previous page", next: "Next page", first: "First page", pagination: "Tournament pages",
  online: "Online", in_person: "In person", register: "Register",
  backToCatalog: "Back to tournaments", eventNotFound: "Event unavailable",
  eventUnavailable: "The event could not be loaded.", eventDetails: "Tournament details",
  eventCapacity: "Capacity", join: "Join",
  externalRegistration: "Registration is completed on an external website.",
  eventLink: "Event link", copy: "Copy link", copied: "Link copied.",
  copyFailed: "You can copy the link from the field above.",
  capacity: (count) => count === 1 ? "1 spot" : `${count.toLocaleString("en")} spots`,
};

export function getCatalogCopy(locale: CatalogLocale) {
  return locale === "en" ? englishCopy : catalogCopy;
}

export function localizedCatalogPath(locale: CatalogLocale, path: string) {
  return locale === "en" ? `/en${path.replace(/^\/(?=\?|$)/, "")}` : path;
}
