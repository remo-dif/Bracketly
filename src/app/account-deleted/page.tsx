import { requestLocale } from "@/i18n/request";
import { localizedCatalogPath } from "@/i18n/routing";
import { getDeletionCopy } from "@/i18n/account-deletion";
import styles from "../organizer/settings/delete-account/account.module.css";

export default async function AccountDeleted() {
  const locale = await requestLocale();
  const copy = getDeletionCopy(locale);
  return (
    <main className={styles.account}>
      <section className={styles.account__panel} aria-labelledby="account-deleted-title">
        <h1 id="account-deleted-title" className={styles.account__title}>{copy.deleted}</h1>
        <p>{copy.analytics}</p>
        <a className={styles.account__button} href={localizedCatalogPath(locale, "/")}>{copy.catalog}</a>
      </section>
    </main>
  );
}
