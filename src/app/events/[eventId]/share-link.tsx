"use client";

import { useState } from "react";
import styles from "./event.module.css";

export function ShareLink({ href, labels }: { href: string; labels: Record<"eventLink" | "copy" | "copied" | "copyFailed", string> }) {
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
      <label htmlFor="event-link">{labels.eventLink}</label>
      <input id="event-link" value={href} readOnly onFocus={(event) => event.currentTarget.select()} />
      <button className={styles.copy} type="button" onClick={copyLink}>{labels.copy}</button>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
