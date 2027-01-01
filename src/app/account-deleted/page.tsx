import { requestLocale } from "@/i18n/request";
import { localizedCatalogPath } from "@/i18n/routing";
import { getDeletionCopy } from "@/i18n/account-deletion";
import styles from "../organizer/account/account.module.css";

export default async function AccountDeleted() {
  const locale = await requestLocale();
  const copy = getDeletionCopy(locale);
  return (
    <main className={styles.account}>
      <h1>{copy.deleted}</h1>
      <p>{copy.analytics}</p>
      <a href={localizedCatalogPath(locale, "/")}>{copy.catalog}</a>
    </main>
  );
}
