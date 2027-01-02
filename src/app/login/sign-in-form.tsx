"use client";

import { useTransition } from "react";
import styles from "./login.module.css";

export function SignInForm({ action, labels, describedBy }: {
  action: () => Promise<void>;
  labels: { discord: string; signingIn: string };
  describedBy?: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <form action={action} aria-busy={pending} onSubmit={(event) => {
      event.preventDefault();
      startTransition(async () => { await action(); });
    }}>
      <button className={styles.login__action} type="submit" disabled={pending}
        aria-describedby={describedBy}>
        <span className={styles.login__actionLabel} aria-hidden={pending} data-active={!pending}>{labels.discord}</span>
        <span className={styles.login__actionLabel} aria-hidden={!pending} data-active={pending}>{labels.signingIn}</span>
        <span className={styles.login__actionIcon} aria-hidden="true">↗</span>
      </button>
    </form>
  );
}
