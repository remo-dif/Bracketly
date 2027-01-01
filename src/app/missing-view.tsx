import type { CatalogLocale } from "@/i18n/routing";
import { ArcadeHeader } from "./arcade-brand";
import styles from "./events/[eventId]/event.module.css";
import { getCatalogCopy, localizedCatalogPath } from "@/i18n/catalog";

export function MissingView({ locale }: { locale: CatalogLocale }) {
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
