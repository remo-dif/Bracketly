import { cookies, headers } from "next/headers";
import { localeCookie, localeCookieOptions, localeHeader, locationHeader, parseLocale, type CatalogLocale } from "./routing";

export async function requestLocale() {
  return parseLocale((await headers()).get(localeHeader) ?? undefined);
}

export async function requestLocation() {
  return (await headers()).get(locationHeader) ?? "/";
}

export async function preferredLocale() {
  return parseLocale((await cookies()).get(localeCookie)?.value);
}

export async function saveLocale(locale: CatalogLocale) {
  (await cookies()).set(localeCookie, locale, {
    ...localeCookieOptions, secure: process.env.NODE_ENV === "production",
  });
}
