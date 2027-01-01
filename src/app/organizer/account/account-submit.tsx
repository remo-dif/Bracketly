"use client";

import { useFormStatus } from "react-dom";
import styles from "./account.module.css";

export function AccountSubmit({ label, pendingLabel, destructive }: {
  label: string;
  pendingLabel: string;
  destructive?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button className={destructive ? `${styles.account__button} ${styles["account__button--danger"]}` : styles.account__button}
      type="submit" disabled={pending} aria-busy={pending}>
      <span className={styles.account__buttonLabel} aria-hidden={pending} data-active={!pending}>{label}</span>
      <span className={styles.account__buttonLabel} aria-hidden={!pending} data-active={pending}>{pendingLabel}</span>
    </button>
  );
}
