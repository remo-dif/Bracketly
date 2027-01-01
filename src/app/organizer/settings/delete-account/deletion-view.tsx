import type { CatalogLocale } from "@/i18n/routing";
import { getDeletionCopy } from "@/i18n/account-deletion";
import { localizedCatalogPath, settingsPath } from "@/i18n/routing";
import { AccountSubmit } from "./account-submit";
import styles from "./account.module.css";

export function DeletionView({ locale, status, impact, verified, deleteAccount, reauthenticateForDeletion }: {
  locale: CatalogLocale; status?: string | string[]; verified: boolean;
  impact: { events: number; reports: number } | null;
  deleteAccount: (data: FormData) => Promise<void>; reauthenticateForDeletion: () => Promise<void>;
}) {
  const copy = getDeletionCopy(locale);
  const error = status === "reauth-failed" ? copy.reauthFailed
    : status === "confirmation-required" ? copy.confirmationRequired
      : status === "delete-failed" ? copy.failed : null;

  return (
    <main className={styles.account}>
      <a className={styles.account__back} href={localizedCatalogPath(locale, settingsPath)}>{copy.back}</a>
      <section className={styles.account__panel} aria-labelledby="account-title">
        <h1 id="account-title" className={styles.account__title}>{copy.title}</h1>
        {impact ? <p className={styles.account__impact}>{copy.impact(impact.events, impact.reports)}</p> : <p role="alert">{copy.unavailable}</p>}
        <p>{copy.external}</p>
        <p>{copy.analytics}</p>
        {error && <p className={styles.account__error} role="alert">{error}</p>}
        {impact && (verified ? (
          <form className={styles.account__form} action={deleteAccount}>
            <p role="status">{copy.review}</p>
            <label className={styles.account__confirm}>
              <input name="confirm" type="checkbox" value="yes" required /> {copy.confirm}
            </label>
            <AccountSubmit label={copy.submit} pendingLabel={copy.pending} destructive />
          </form>
        ) : (
          <form className={styles.account__form} action={reauthenticateForDeletion}>
            <AccountSubmit label={copy.reauth} pendingLabel={copy.verifying} />
          </form>
        ))}
      </section>
    </main>
  );
}
