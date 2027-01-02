import type { CatalogLocale } from "@/i18n/routing";
import { getDeletionCopy } from "@/i18n/account-deletion";
import { localizedCatalogPath, settingsPath } from "@/i18n/routing";
import { AccountConfirmation, AccountSubmit } from "./account-submit";
import styles from "./account.module.css";

export function DeletionView({ locale, status, impact, verified, deleteAccount, reauthenticateForDeletion }: {
  locale: CatalogLocale; status?: string | string[]; verified: boolean;
  impact: { events: number; reports: number } | null;
  deleteAccount: (data: FormData) => Promise<void>; reauthenticateForDeletion: () => Promise<void>;
}) {
  const copy = getDeletionCopy(locale);
  const number = new Intl.NumberFormat(locale);
  const error = status === "reauth-failed" ? copy.reauthFailed
    : status === "confirmation-required" ? copy.confirmationRequired
      : status === "delete-failed" ? copy.failed : null;

  return (
    <main className={styles.account}>
      <a className={styles.account__back} href={localizedCatalogPath(locale, settingsPath)}>
        <span aria-hidden="true">←</span> {copy.back}
      </a>
      <header className={styles.account__intro}>
        <p className={styles.account__eyebrow}>{copy.area}</p>
        <h1 className={styles.account__title}>{copy.title}</h1>
        <p>{copy.irreversible}</p>
      </header>

      <div className={styles.account__layout}>
        <section className={styles.account__panel} aria-labelledby="account-impact">
          <h2 id="account-impact" className={styles.account__subtitle}>{copy.impactTitle}</h2>
          {impact ? (
            <dl className={styles.account__metrics}>
              <div><dt>{copy.events}</dt><dd>{number.format(impact.events)}</dd></div>
              <div><dt>{copy.reports}</dt><dd>{number.format(impact.reports)}</dd></div>
            </dl>
          ) : <p role="alert">{copy.unavailable}</p>}
          <p>{copy.impact}</p>
          <p>{copy.external}</p>
          <p>{copy.analytics}</p>
        </section>

        <section className={styles.account__panel} aria-labelledby="account-verification">
          <div className={styles.account__step}>
            <span className={styles.account__stepNumber} aria-hidden="true">01</span>
            <div className={styles.account__stepBody}>
              <h2 id="account-verification" className={styles.account__subtitle}>{copy.verifyTitle}</h2>
              {!verified || !impact ? <p>{copy.verifyHint}</p> : <p role="status">{copy.review}</p>}
              {impact && !verified && (
                <form action={reauthenticateForDeletion}>
                  <AccountSubmit label={copy.reauth} pendingLabel={copy.verifying} />
                </form>
              )}
            </div>
          </div>

          <div className={styles.account__step}>
            <span className={styles.account__stepNumber} aria-hidden="true">02</span>
            <div className={styles.account__stepBody}>
              <h2 className={styles.account__subtitle}>{copy.confirmTitle}</h2>
              {(!impact || !verified) && <p>{copy.confirmHint}</p>}
              {error && <p className={styles.account__error} role="alert">{error}</p>}
              {impact && verified ? (
                <form key={typeof status === "string" ? status : undefined} action={deleteAccount}>
                  <AccountConfirmation confirm={copy.confirm} label={copy.submit} pendingLabel={copy.pending}
                    pendingMessage={copy.pendingMessage} />
                </form>
              ) : (
                <AccountConfirmation confirm={copy.confirm} label={copy.submit} pendingLabel={copy.pending}
                  pendingMessage={copy.pendingMessage} disabled />
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
