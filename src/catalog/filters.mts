import { z } from "zod";
import countries from "i18n-iso-countries";

export type CatalogQuery = Record<string, string | string[] | undefined>;

const game = z.string().max(120).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const country = z.string().refine((value) => Object.hasOwn(countries.getAlpha2Codes(), value));
const format = z.enum(["online", "in_person"]);
const date = z.iso.date();
const page = z.string().regex(/^[1-9]\d{0,7}$/).transform(Number);

export function parseCatalogFilters(query: CatalogQuery) {
  return {
    game: game.safeParse(query.game).data,
    country: country.safeParse(query.country).data,
    format: format.safeParse(query.format).data,
    date: date.safeParse(query.date).data,
    page: page.safeParse(query.page).data ?? 1,
  };
}

export type CatalogFilters = ReturnType<typeof parseCatalogFilters>;
export const pageSize = 24;
export const catalogCountries = Object.keys(countries.getAlpha2Codes());

export function catalogPageUrl(filters: CatalogFilters, pageNumber: number) {
  const params = new URLSearchParams();
  for (const key of ["game", "country", "format", "date"] as const) {
    const value = filters[key];
    if (value) params.set(key, value);
  }
  if (pageNumber > 1) params.set("page", String(pageNumber));
  return params.size ? `/?${params}` : "/";
}
