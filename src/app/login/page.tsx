import Link from "next/link";
import { authMessages } from "@/i18n/auth.mts";
import { ArcadeHeader, VsPoster } from "../arcade-brand";
import { signInWithDiscord } from "./actions";
import styles from "./login.module.css";

export default async function Login({ searchParams }: PageProps<"/login">) {
  const { status } = await searchParams;
  const message = status === "failed" ? authMessages.failed
    : status === "unavailable" ? authMessages.unavailable : null;

  return (
    <div className={styles.shell}>
      <ArcadeHeader area="login" />
      <main className={styles.main}>
        <Link className={styles.back} href="/" prefetch={false}>
          <span aria-hidden="true">←</span> {authMessages.back}
        </Link>
        <div className={styles.frame}>
          <div className={styles.art} aria-hidden="true">
            <VsPoster className={styles.poster} />
            <p className={styles.round}>{authMessages.nextRound}<br /><em>{authMessages.round}</em></p>
          </div>
          <section className={styles.panel} aria-labelledby="login-title">
            <p className={styles.kicker}>{authMessages.organizer}</p>
            <h1 id="login-title">{authMessages.login}</h1>
            <p className={styles.lead}>{authMessages.loginPurpose}</p>
            {message && <p id="login-error" className={styles.error} role="alert">{message}</p>}
            <form action={signInWithDiscord}>
              <button className={styles.signIn} type="submit" aria-describedby={message ? "login-error" : undefined}>
                {authMessages.discord}<span aria-hidden="true">↗</span>
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
