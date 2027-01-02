import type { CatalogLocale } from "@/i18n/routing";
import { localizedCatalogPath } from "@/i18n/routing";
import Link from "next/link";
import { getAuthMessages } from "@/i18n/auth.mts";
import { getSettingsCopy } from "@/i18n/settings";
import { ArcadeHeader, VsPoster } from "../arcade-brand";
import { SignInForm } from "./sign-in-form";
import styles from "./login.module.css";

export function LoginView({ locale, status, signInWithDiscord }: {
  locale: CatalogLocale; status?: string | string[]; signInWithDiscord: () => Promise<void>;
}) {
  const authMessages = getAuthMessages(locale);
  const organizerUnavailable = status === "organizer-unavailable";
  const message = status === "failed" ? authMessages.failed
    : status === "unavailable" ? authMessages.unavailable
      : status === "session-expired" ? authMessages.sessionExpired
        : status === "organizer-missing" ? authMessages.organizerMissing
          : organizerUnavailable ? authMessages.organizerUnavailable : null;

  return (
    <div className={styles.login}>
      <ArcadeHeader area="login" locale={locale} alternateHref={localizedCatalogPath(locale === "it" ? "en" : "it", message ? `/login?status=${status}` : "/login")} />
      <main className={styles.login__main} lang={locale}>
        <Link className={styles.login__back} href={localizedCatalogPath(locale, "/")} prefetch={false}>
          <span aria-hidden="true">←</span> {authMessages.back}
        </Link>
        <div className={styles.login__frame}>
          <div className={styles.login__art} aria-hidden="true">
            <VsPoster className={styles.login__poster} />
            <p className={styles.login__round}>{authMessages.nextRound}<br /><em>{authMessages.round}</em></p>
          </div>
          <section className={styles.login__panel} aria-labelledby="login-title">
            <p className={styles.login__kicker}>{getSettingsCopy(locale).area}</p>
            <h1 id="login-title" className={styles.login__title}>{organizerUnavailable ? authMessages.organizer : authMessages.login}</h1>
            {!organizerUnavailable && <p className={styles.login__lead}>{authMessages.loginPurpose}</p>}
            {message && <p id="login-error" className={styles.login__error} role="alert">{message}</p>}
            {organizerUnavailable ? (
              <Link className={`${styles.login__action} ${styles["login__action--retry"]}`}
                href={localizedCatalogPath(locale, "/organizer")} prefetch={false} aria-describedby="login-error">
                {authMessages.retryOrganizer}<span aria-hidden="true">→</span>
              </Link>
            ) : (
              <SignInForm action={signInWithDiscord}
                labels={{ discord: authMessages.discord, signingIn: authMessages.signingIn }}
                describedBy={message ? "login-error" : undefined} />
            )}
          </section>
        </div>
      </main>
      <footer className={styles.login__footer}>BRACKETLY</footer>
    </div>
  );
}
