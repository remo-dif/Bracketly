import type { CatalogLocale } from "@/i18n/routing";
import { localizedCatalogPath } from "@/i18n/routing";
import { getDeletionCopy } from "@/i18n/account-deletion";
import styles from "../organizer/settings/delete-account/account.module.css";

export function DeletedView({ locale }: { locale: CatalogLocale }) {
  const copy = getDeletionCopy(locale);
  return (
    <main className={`${styles.account} ${styles["account--complete"]}`}>
      <section className={`${styles.account__panel} ${styles["account__panel--complete"]}`}
        aria-labelledby="account-deleted-title">
        <p className={styles.account__badge}><span aria-hidden="true">✓</span> {copy.deletedBadge}</p>
        <p className={styles.account__eyebrow}>{copy.area}</p>
        <h1 id="account-deleted-title" className={styles.account__title}>{copy.deleted}</h1>
        <p>{copy.external}</p>
        <p>{copy.analytics}</p>
        <a className={`${styles.account__button} ${styles["account__button--catalog"]}`}
          href={localizedCatalogPath(locale, "/")}>{copy.catalog}<span aria-hidden="true"> →</span></a>
      </section>
      <footer className={styles.account__footer}>BRACKETLY</footer>
    </main>
  );
}
