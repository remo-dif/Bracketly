import type { CatalogLocale } from "./routing";

export const reportCopy = {
  views: "Visualizzazioni",
  clicks: "Click di iscrizione",
  declared: "Iscritti dichiarati",
  pending: "Da dichiarare",
  missing: "Non disponibile",
  note: "Nota (facoltativa)",
  help: "Indica quanti iscritti attribuisci a Bracketly.",
  noteHelp: "Usa al massimo 500 caratteri. Evita nomi o altri dati personali.",
  title: "Report iscritti",
  create: "Compila report",
  edit: "Modifica report",
  save: "Salva report",
  saving: "Salvataggio…",
  saved: "Report salvato.",
  failed: "Non è stato possibile salvare il report. Riprova.",
  invalid: "Controlla i campi indicati.",
  invalidCount: "Inserisci un numero intero da 0 a 2.147.483.647.",
  invalidNote: "La nota può contenere al massimo 500 caratteri.",
  opens: (date: string, zone: string) => `Report disponibile dal ${date} (${zone}).`,
  back: "Torna all’area organizzatore",
  registrationLink: (title: string, edit: boolean) => `${edit ? "Modifica report" : "Compila report"}: ${title}`,
  previous: "Pagina precedente",
  next: "Pagina successiva",
  pagination: "Pagine degli eventi",
  noPage: "Non ci sono eventi in questa pagina.",
  reachSummary: "Risultati degli eventi in questa pagina",
  reachHelp: "Le visualizzazioni e i clic misurano il traffico. Solo gli iscritti dichiarati sono attribuiti a Bracketly.",
  attributed: "Iscritti attribuiti a Bracketly",
  noDeclarations: "Nessun report",
  reportedEvents: (count: number, total: number) => `Report ricevuti: ${count} su ${total}`,
  pageEventCount: (count: number) => count === 1 ? "1 evento in questa pagina" : `${count} eventi in questa pagina`,
  pagePendingReports: (count: number) => count === 1 ? "1 report da compilare" : `${count} report da compilare`,
};

const dashboardEnglish: Pick<typeof reportCopy,
  "views" | "clicks" | "declared" | "pending" | "missing" | "create" | "edit" | "saved" |
  "opens" | "registrationLink" | "previous" | "next" | "pagination" | "noPage" |
  "reachSummary" | "reachHelp" | "attributed" | "noDeclarations" | "reportedEvents" |
  "pageEventCount" | "pagePendingReports"> = {
  views: "Views",
  clicks: "Registration clicks",
  declared: "Reported registrations",
  pending: "Awaiting report",
  missing: "Unavailable",
  create: "Submit report",
  edit: "Edit report",
  saved: "Report saved.",
  opens: (date, zone) => `Report available from ${date} (${zone}).`,
  registrationLink: (title, edit) => `${edit ? "Edit report" : "Submit report"}: ${title}`,
  previous: "Previous page",
  next: "Next page",
  pagination: "Event pages",
  noPage: "There are no events on this page.",
  reachSummary: "Results for events on this page",
  reachHelp: "Views and clicks measure traffic. Only reported registrations are attributed to Bracketly.",
  attributed: "Registrations attributed to Bracketly",
  noDeclarations: "No reports",
  reportedEvents: (count, total) => `Reports received: ${count.toLocaleString("en")} of ${total.toLocaleString("en")}`,
  pageEventCount: (count) => count === 1 ? "1 event on this page" : `${count.toLocaleString("en")} events on this page`,
  pagePendingReports: (count) => count === 1 ? "1 report to submit" : `${count.toLocaleString("en")} reports to submit`,
};

export function getDashboardReportCopy(locale: CatalogLocale) {
  return locale === "en" ? dashboardEnglish : reportCopy;
}
