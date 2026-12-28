"use client";

import { useState } from "react";
import { catalogCopy } from "@/i18n/catalog";
import styles from "./event.module.css";

export function ShareLink({ href }: { href: string }) {
  const [message, setMessage] = useState("");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(href, window.location.origin).href);
      setMessage(catalogCopy.copied);
    } catch {
      setMessage(catalogCopy.copyFailed);
    }
  }

  return (
    <div className={styles.share}>
      <label htmlFor="event-link">{catalogCopy.eventLink}</label>
      <input id="event-link" value={href} readOnly onFocus={(event) => event.currentTarget.select()} />
      <button className={styles.copy} type="button" onClick={copyLink}>{catalogCopy.copy}</button>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
