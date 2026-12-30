"use client";

import { useState, type ReactNode } from "react";
import styles from "./event.module.css";

export function ShareLink({ href, labels, hint, children }: {
  href: string;
  labels: Record<"eventLink" | "copy" | "copied" | "copyFailed", string>;
  hint: string;
  children: ReactNode;
}) {
  const [message, setMessage] = useState("");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(href, window.location.origin).href);
      setMessage(labels.copied);
    } catch {
      setMessage(labels.copyFailed);
    }
  }

  return (
    <div className={styles.share}>
      <div className={styles.actions}>
        {children}
        <button className={styles.copy} type="button" onClick={copyLink}>{labels.copy}</button>
      </div>
      <p>{hint}</p>
      <div className={styles.shareField}>
        <label htmlFor="event-link">{labels.eventLink}</label>
        <input id="event-link" value={href} readOnly onFocus={(event) => event.currentTarget.select()} />
      </div>
      <p role="status">{message}</p>
    </div>
  );
}
