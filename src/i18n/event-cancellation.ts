import type { CatalogLocale } from "./routing";

const italian = {
  action: "Annulla evento",
  title: "Annullare questo evento?",
  description: "L’evento uscirà dal catalogo. Lo storico e le statistiche saranno conservati. Questa azione è irreversibile.",
  keep: "Mantieni evento",
  confirm: "Conferma annullamento",
  pending: "Annullamento in corso…",
  status: "Annullato",
  notice: "Questo evento è stato annullato.",
  failed: "Non è stato possibile confermare l’annullamento. Riprova per verificare lo stato.",
  unavailable: "Questo evento non è disponibile.",
  already_started: "L’evento è già iniziato.",
  report_exists: "Hai già inviato un report per questo evento.",
};

const english: typeof italian = {
  action: "Cancel event",
  title: "Cancel this event?",
  description: "The event will leave the catalog. Its history and statistics will be preserved. This action cannot be undone.",
  keep: "Keep event",
  confirm: "Confirm cancellation",
  pending: "Cancelling event…",
  status: "Cancelled",
  notice: "This event has been cancelled.",
  failed: "Cancellation could not be confirmed. Retry to check the event’s status.",
  unavailable: "This event is unavailable.",
  already_started: "The event has already started.",
  report_exists: "A report has already been submitted for this event.",
};

export type CancellationCopy = typeof italian;

export function getCancellationCopy(locale: CatalogLocale): CancellationCopy {
  return locale === "en" ? english : italian;
}
