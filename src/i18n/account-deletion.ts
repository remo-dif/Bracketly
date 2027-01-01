import type { CatalogLocale } from "./routing";

const messages = {
  it: {
    title: "Cancella account",
    back: "Torna alle impostazioni",
    impact: (events: number, reports: number) => `Eventi da rimuovere: ${events}. Report da rimuovere: ${reports}. Verranno rimossi anche visualizzazioni e click.`,
    external: "Le iscrizioni esterne restano attive. I tornei non vengono annullati.",
    analytics: "L’eventuale pulizia dei dati analytics avviene separatamente.",
    reauth: "Verifica con Discord",
    review: "Identità verificata. Conferma entro cinque minuti.",
    confirm: "Confermo di voler cancellare definitivamente il mio account Bracketly.",
    submit: "Cancella definitivamente",
    unavailable: "La cancellazione è temporaneamente indisponibile.",
    reauthFailed: "Verifica Discord non completata. Accedi con lo stesso account e riprova.",
    confirmationRequired: "Conferma la cancellazione dopo aver verificato la tua identità.",
    failed: "Non è stato possibile confermare la cancellazione. Riprova.",
    deleted: "Account Bracketly cancellato",
    catalog: "Vai al catalogo",
    settings: "Impostazioni account",
    settingsAction: "Apri impostazioni",
    settingsHint: "Gestisci lingua, tema e account Bracketly.",
    pending: "Cancellazione in corso…",
    verifying: "Apertura di Discord…",
  },
  en: {
    title: "Delete account",
    back: "Back to settings",
    impact: (events: number, reports: number) => `Events to remove: ${events}. Reports to remove: ${reports}. Their views and clicks will also be removed.`,
    external: "External registrations remain active. Your tournaments are not cancelled.",
    analytics: "Any analytics cleanup is handled separately.",
    reauth: "Verify with Discord",
    review: "Identity verified. Confirm within five minutes.",
    confirm: "I confirm that I want to permanently delete my Bracketly account.",
    submit: "Permanently delete account",
    unavailable: "Account deletion is temporarily unavailable.",
    reauthFailed: "Discord verification was interrupted. Sign in with the same account and try again.",
    confirmationRequired: "Verify your identity and confirm account deletion.",
    failed: "We could not confirm the deletion. Try again.",
    deleted: "Bracketly account deleted",
    catalog: "Go to the catalog",
    settings: "Account settings",
    settingsAction: "Open settings",
    settingsHint: "Manage your language, theme, and Bracketly account.",
    pending: "Deleting account…",
    verifying: "Opening Discord…",
  },
};

export function getDeletionCopy(locale: CatalogLocale) {
  return messages[locale];
}
