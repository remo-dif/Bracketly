export type CatalogLocale = "it" | "en";

export const localeCookie = "bracketly_locale";
export const localeHeader = "x-bracketly-locale";
export const locationHeader = "x-bracketly-location";

export function parseLocale(value: string | undefined): CatalogLocale {
  return value === "en" ? "en" : "it";
}

export function localizedCatalogPath(locale: CatalogLocale, path: string) {
  return locale === "en" ? `/en${path.replace(/^\/(?=\?|$)/, "")}` : path;
}

export const localeCookieOptions = {
  path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365,
} as const;
