import type { CatalogLocale } from "./routing";

const english = {
  title: "Settings",
  preferences: "Preferences",
  local: "Language and theme apply to this browser.",
  language: "Language",
  account: "Account",
  deletion: "Permanently remove your Bracketly account and its events and reports.",
  back: "Back to organizer dashboard",
};

const italian: typeof english = {
  title: "Impostazioni",
  preferences: "Preferenze",
  local: "Lingua e tema si applicano a questo browser.",
  language: "Lingua",
  account: "Account",
  deletion: "Rimuovi definitivamente il tuo account Bracketly, i tuoi eventi e i report.",
  back: "Torna alla dashboard organizzatore",
};

export function getSettingsCopy(locale: CatalogLocale) {
  return locale === "it" ? italian : english;
}
