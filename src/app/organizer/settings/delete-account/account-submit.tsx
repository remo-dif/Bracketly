"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import styles from "./account.module.css";

export function AccountSubmit({ label, pendingLabel, destructive, disabled }: {
  label: string;
  pendingLabel: string;
  destructive?: boolean;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button className={destructive ? `${styles.account__button} ${styles["account__button--danger"]}` :
      `${styles.account__button} ${styles["account__button--discord"]}`}
      type="submit" disabled={disabled || pending} aria-busy={pending}>
      <span className={styles.account__buttonLabel} aria-hidden={pending} data-active={!pending}>{label}</span>
      <span className={styles.account__buttonLabel} aria-hidden={!pending} data-active={pending}>{pendingLabel}</span>
    </button>
  );
}

export function AccountConfirmation({ confirm, label, pendingLabel, pendingMessage, disabled }: {
  confirm: string;
  label: string;
  pendingLabel: string;
  pendingMessage: string;
  disabled?: boolean;
}) {
  const [checked, setChecked] = useState(false);
  const { pending } = useFormStatus();

  return (
    <div className={styles.account__form}>
      <label className={styles.account__confirm}>
        <input name="confirm" type="checkbox" value="yes" required checked={checked}
          disabled={disabled || pending} onChange={(event) => setChecked(event.target.checked)} />
        {confirm}
      </label>
      <AccountSubmit label={label} pendingLabel={pendingLabel} destructive disabled={disabled || !checked} />
      <p className={styles.account__pending} role="status">{pending ? pendingMessage : ""}</p>
    </div>
  );
}
