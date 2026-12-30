"use client";

import { useState, type ReactNode } from "react";
import styles from "./event.module.css";

export function ShareLink({ href, labels, hint, children }: {
  href: string;
  labels: Record<"eventLink" | "copy" | "copied" | "copyFailed", string>;
  hint: string;
  children: ReactNode;
}) {
  const [status, setStatus] = useState<"copied" | "fallback" | null>(null);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(href, window.location.origin).href);
      setStatus("copied");
    } catch {
      setStatus("fallback");
    }
  }

  return (
    <div className={styles.share}>
      <div className={styles.actions}>
        {children}
        <button className={styles.copy} type="button" onClick={copyLink}>{labels.copy}</button>
      </div>
      <p>{hint}</p>
      <p role="status">{status === "copied" ? labels.copied : status === "fallback" ? labels.copyFailed : ""}</p>
      {status === "fallback" && (
        <div className={styles.shareField}>
          <label htmlFor="event-link">{labels.eventLink}</label>
          <input id="event-link" value={href} readOnly onFocus={(event) => event.currentTarget.select()} />
        </div>
      )}
    </div>
  );
}
