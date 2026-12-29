import { ArcadeHeader } from "./arcade-brand";
import styles from "./events/[eventId]/event.module.css";
import { requestLocale } from "@/i18n/request";
import { getCatalogCopy, localizedCatalogPath } from "@/i18n/catalog";

export default async function NotFound() {
  const locale = await requestLocale();
  const copy = getCatalogCopy(locale);
  const title = locale === "en" ? "Page not found" : "Pagina non trovata";

  return (
    <>
      <ArcadeHeader area="catalog" locale={locale}
        alternateHref={localizedCatalogPath(locale === "it" ? "en" : "it", "/")} />
      <main className={styles.page}>
        <a className={styles.back} href={localizedCatalogPath(locale, "/")}>{copy.backToCatalog}</a>
        <h1>{title}</h1>
      </main>
    </>
  );
}
