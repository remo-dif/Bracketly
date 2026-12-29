import type { CatalogLocale } from "./routing";

export const eventCopy = {
  list: "I tuoi eventi",
  empty: "Non hai ancora pubblicato eventi.",
  create: "Nuovo evento",
  edit: "Modifica evento",
  publish: "Pubblica evento",
  save: "Salva modifiche",
  pending: "Salvataggio…",
  published: "Evento pubblicato.",
  saved: "Modifiche salvate.",
  error: "Non è stato possibile salvare l’evento. Riprova.",
  loadError: "Non è stato possibile caricare gli eventi. Ricarica la pagina.",
  invalid: "Controlla i campi indicati.",
  rateLimited: "Hai raggiunto il limite di 5 pubblicazioni all’ora. Riprova più tardi.",
  gameUnavailable: "Scegli un gioco disponibile.",
  future: "Scegli una data e un’ora future.",
  back: "Torna ai tuoi eventi",
  choose: "Seleziona",
  online: "Online",
  in_person: "Dal vivo",
  labels: {
    title: "Titolo",
    game_id: "Gioco",
    localStart: "Data e ora locali",
    time_zone: "Fuso orario dell’evento",
    country_code: "Paese",
    format: "Formato",
    capacity: "Posti",
    registration_url: "Link di iscrizione",
    description: "Descrizione breve",
  },
  errors: {
    title: "Inserisci un titolo di massimo 120 caratteri.",
    game_id: "Scegli un gioco.",
    localStart: "Scegli una data e un’ora valide e univoche nel fuso indicato.",
    time_zone: "Scegli un fuso orario.",
    country_code: "Scegli un paese.",
    format: "Scegli un formato.",
    capacity: "Inserisci un numero intero positivo.",
    registration_url: "Inserisci un link HTTPS valido, senza credenziali.",
    description: "Inserisci una descrizione di massimo 500 caratteri.",
  },
};

const newEventEnglish: typeof eventCopy = {
  ...eventCopy,
  create: "New event",
  publish: "Publish event",
  pending: "Publishing…",
  published: "Event published.",
  error: "The event could not be saved. Try again.",
  loadError: "The event form could not be loaded. Reload the page.",
  invalid: "Check the highlighted fields.",
  rateLimited: "You’ve reached the limit of 5 publications per hour. Try again later.",
  gameUnavailable: "Choose an available game.",
  future: "Choose a future date and time.",
  back: "Back to your events",
  choose: "Select",
  online: "Online",
  in_person: "In person",
  labels: {
    title: "Tournament name", game_id: "Game", localStart: "Local date and time",
    time_zone: "Event time zone", country_code: "Country", format: "Format",
    capacity: "Capacity", registration_url: "Registration link", description: "Short description",
  },
  errors: {
    title: "Enter a title of up to 120 characters.",
    game_id: "Choose a game.",
    localStart: "Choose a valid, unambiguous date and time in the selected time zone.",
    time_zone: "Choose a time zone.", country_code: "Choose a country.",
    format: "Choose a format.", capacity: "Enter a positive whole number.",
    registration_url: "Enter a valid HTTPS link without credentials.",
    description: "Enter a description of up to 500 characters.",
  },
};

export function getNewEventCopy(locale: CatalogLocale) {
  return locale === "en" ? newEventEnglish : eventCopy;
}

export function getDashboardEventCopy(locale: CatalogLocale) {
  if (locale === "it") return eventCopy;

  return {
    list: "Your events",
    empty: "You haven’t published any events yet.",
    create: newEventEnglish.create,
    edit: "Edit event",
    published: newEventEnglish.published,
    saved: "Changes saved.",
    loadError: "The events could not be loaded. Reload the page.",
  };
}
