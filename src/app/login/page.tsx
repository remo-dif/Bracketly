import { requestLocale } from "@/i18n/request";
import { localizedCatalogPath } from "@/i18n/routing";
import Link from "next/link";
import { redirect } from "next/navigation";
import { serverAuth } from "@/auth/server";
import { getAuthMessages } from "@/i18n/auth.mts";
import { ArcadeHeader, VsPoster } from "../arcade-brand";
import { signInWithDiscord } from "./actions";
import { SignInForm } from "./sign-in-form";
import styles from "./login.module.css";

export default async function Login({ searchParams }: PageProps<"/login">) {
  const locale = await requestLocale();
  const authMessages = getAuthMessages(locale);
  const { status } = await searchParams;
  if (!status || status === "failed") {
    const auth = await serverAuth();
    const result = await auth?.auth.getUser();
    if (result?.data.user && !result.error) redirect(localizedCatalogPath(locale, "/organizer"));
  }
  const organizerUnavailable = status === "organizer-unavailable";
  const message = status === "failed" ? authMessages.failed
    : status === "unavailable" ? authMessages.unavailable
      : status === "session-expired" ? authMessages.sessionExpired
        : status === "organizer-missing" ? authMessages.organizerMissing
          : organizerUnavailable ? authMessages.organizerUnavailable : null;

  return (
    <div className={styles.shell}>
      <ArcadeHeader area="login" locale={locale} alternateHref={localizedCatalogPath(locale === "it" ? "en" : "it", message ? `/login?status=${status}` : "/login")} />
      <main className={styles.main} lang={locale}>
        <Link className={styles.back} href={localizedCatalogPath(locale, "/")} prefetch={false}>
          <span aria-hidden="true">←</span> {authMessages.back}
        </Link>
        <div className={styles.frame}>
          <div className={styles.art} aria-hidden="true">
            <VsPoster className={styles.poster} />
            <p className={styles.round}>{authMessages.nextRound}<br /><em>{authMessages.round}</em></p>
          </div>
          <section className={styles.panel} aria-labelledby="login-title">
            {!organizerUnavailable && <p className={styles.kicker}>{authMessages.organizer}</p>}
            <h1 id="login-title">{organizerUnavailable ? authMessages.organizer : authMessages.login}</h1>
            {!organizerUnavailable && <p className={styles.lead}>{authMessages.loginPurpose}</p>}
            {message && <p id="login-error" className={styles.error} role="alert">{message}</p>}
            {organizerUnavailable ? (
              <Link className={styles.signIn} href={localizedCatalogPath(locale, "/organizer")}
                prefetch={false} aria-describedby="login-error">{authMessages.retryOrganizer}</Link>
            ) : (
              <SignInForm action={signInWithDiscord}
                labels={{ discord: authMessages.discord, signingIn: authMessages.signingIn }}
                describedBy={message ? "login-error" : undefined} />
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
