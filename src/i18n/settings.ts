import type { CatalogLocale } from "./routing";

const english = {
  title: "Account settings",
  area: "Account area",
  preferences: "Preferences",
  local: "Language and theme apply to this browser.",
  language: "Language",
  account: "Account",
  deletion: "Review the data affected before permanently deleting your Bracketly account.",
  back: "Back to organizer dashboard",
};

const italian: typeof english = {
  title: "Impostazioni account",
  area: "Area account",
  preferences: "Preferenze",
  local: "Lingua e tema si applicano a questo browser.",
  language: "Lingua",
  account: "Account",
  deletion: "Controlla quali dati verranno rimossi prima di cancellare definitivamente il tuo account Bracketly.",
  back: "Torna alla dashboard organizzatore",
};

export function getSettingsCopy(locale: CatalogLocale) {
  return locale === "it" ? italian : english;
}
