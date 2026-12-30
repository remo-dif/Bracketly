"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { reportCopy } from "@/i18n/reports";
import styles from "../../../reports.module.css";
import type { ReportState } from "./actions";

type ReportFormCopy = Pick<typeof reportCopy,
  "declared" | "help" | "note" | "noteHelp" | "pending" | "saving" | "save">;

function ReportCount({ confirmedCount, copy }: {
  confirmedCount: string;
  copy: ReportFormCopy;
}) {
  const { pending, data } = useFormStatus();
  const submittedCount = data?.get("count");
  const count = pending && typeof submittedCount === "string" ? submittedCount : confirmedCount;

  return (
    <p className={styles.reportCount} role="status" aria-atomic="true">
      {count ? <>{copy.declared} <strong>{count}</strong></> : copy.pending}
      {pending && <span className={styles.muted}> · {copy.saving}</span>}
    </p>
  );
}

export function ReportForm({ action, initial, copy }: {
  action: (previous: ReportState, data: FormData) => Promise<ReportState>;
  initial: ReportState;
  copy: ReportFormCopy;
}) {
  const [state, formAction, pending] = useActionState(action, initial);
  const summary = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.attempt > 0) summary.current?.focus();
  }, [state.attempt]);

  return (
    <form action={formAction} className={styles.reportForm}>
      <ReportCount confirmedCount={initial.count} copy={copy} />
      {state.message && <p role="alert" ref={summary} tabIndex={-1}>{state.message}</p>}
      <fieldset key={state.attempt} disabled={pending}>
        <div className={styles.field}>
          <label htmlFor="declared-count">{copy.declared}</label>
          <input required id="declared-count" name="count" type="number" step={1} min={0} max={2147483647}
            defaultValue={state.count} aria-invalid={state.countError ? true : undefined}
            aria-describedby={state.countError ? "count-help count-error" : "count-help"} />
          <p id="count-help" className={styles.muted}>{copy.help}</p>
          {state.countError && <p id="count-error">{state.countError}</p>}
        </div>
        <div className={styles.field}>
          <label htmlFor="report-note">{copy.note}</label>
          <textarea id="report-note" name="note" rows={4} maxLength={500}
            defaultValue={state.note} aria-invalid={state.noteError ? true : undefined}
            aria-describedby={state.noteError ? "note-help note-error" : "note-help"} />
          <p id="note-help" className={styles.muted}>{copy.noteHelp}</p>
          {state.noteError && <p id="note-error">{state.noteError}</p>}
        </div>
      </fieldset>
      <button className="auth-button" disabled={pending} type="submit">{copy.save}</button>
    </form>
  );
}
