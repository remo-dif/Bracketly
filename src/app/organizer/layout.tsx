import { ArcadeHeader } from "../arcade-brand";
import { requestLocale, requestLocation } from "@/i18n/request";
import { localizedCatalogPath } from "@/i18n/routing";

export default async function OrganizerLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [locale, location] = await Promise.all([requestLocale(), requestLocation()]);
  return <><ArcadeHeader area="organizer" locale={locale}
    alternateHref={localizedCatalogPath(locale === "it" ? "en" : "it", location)} /><div lang="it">{children}</div></>;
}
