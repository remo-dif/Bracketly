"use client";

import type { ReactNode } from "react";
import styles from "./catalog.module.css";

export function FilterSelect({ name, value, children }: { name: string; value?: string; children: ReactNode }) {
  return (
    <span className={styles.selectControl}>
      <select name={name} defaultValue={value ?? ""}
        onPointerDown={(event) => { event.currentTarget.dataset.pointerFocus = ""; }}
        onKeyDown={(event) => { delete event.currentTarget.dataset.pointerFocus; }}
        onBlur={(event) => { delete event.currentTarget.dataset.pointerFocus; }}>
        {children}
      </select>
      <svg className={styles.chevron} aria-hidden="true" focusable="false" width="16" height="16"
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </span>
  );
}
