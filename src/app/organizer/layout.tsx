import { ArcadeHeader } from "../arcade-brand";
import { requestLocale, requestLocation } from "@/i18n/request";
import { localizedCatalogPath, settingsPath } from "@/i18n/routing";

export default async function OrganizerLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [locale, location] = await Promise.all([requestLocale(), requestLocation()]);
  const isSettings = location.split("?")[0] === settingsPath;
  return <><ArcadeHeader area="organizer" locale={locale}
    showTheme={!isSettings}
    alternateHref={isSettings ? undefined : localizedCatalogPath(locale === "it" ? "en" : "it", location)} />{children}</>;
}
