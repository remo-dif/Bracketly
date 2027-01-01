"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import type { reportCopy } from "@/i18n/reports";
import type { CatalogLocale } from "@/i18n/routing";
import { exceedsReportCapacity, parseReportCount } from "@/events/report-count.mts";
import styles from "../../../reports.module.css";
import type { ReportState } from "./actions";

type ReportFormCopy = Pick<typeof reportCopy,
  "declared" | "help" | "note" | "noteHelp" | "pending" | "saving" | "summary" | "confirmed" |
  "capacityWarning" | "conflict" | "savedValue" | "draftValue" | "useSaved" | "saveMine" | "cancelEdit" |
  "saved" | "saveChanges" | "failed">;

function ReportCount({ confirmedCount, copy }: {
  confirmedCount: string;
  copy: ReportFormCopy;
}) {
  const { pending, data } = useFormStatus();
  const submittedCount = data?.get("count");
  const preview = typeof submittedCount === "string" ? parseReportCount(submittedCount) : null;
  const count = pending && preview !== null ? String(preview) : confirmedCount;

  return (
    <aside className={styles["report__summary"]} aria-labelledby="report-summary">
      <h2 id="report-summary" className={styles["report__kicker"]}>{copy.summary}</h2>
      <div role="status" aria-atomic="true">
        <p className={styles["report__count"]} aria-hidden={count === "" ? true : undefined}>{count || "—"}</p>
        <p className={styles["report__muted"]}>{pending ? copy.saving : count ? copy.confirmed : copy.pending}</p>
      </div>
    </aside>
  );
}

export function ReportForm({ action, initial, copy, submitLabel, locale }: {
  action: (previous: ReportState, data: FormData) => Promise<ReportState>;
  initial: ReportState;
  copy: ReportFormCopy;
  submitLabel: string;
  locale: CatalogLocale;
}) {
  const [state, formAction, pending] = useActionState(async (previous: ReportState, data: FormData) => {
    try {
      return await action(previous, data);
    } catch (error) {
      // Let Next handle redirects, while retaining the draft on a lost HTTP response.
      if (!(error instanceof TypeError) && !(error instanceof DOMException && error.name === "AbortError")) throw error;
      return {
        ...previous, count: String(data.get("count") ?? ""), note: String(data.get("note") ?? ""),
        attempt: previous.attempt + 1, saved: false, message: copy.failed,
        countError: undefined, noteError: undefined,
      };
    }
  }, initial);
  const summary = useRef<HTMLElement>(null);
  const countField = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<{ attempt: number; count: string; note: string }>();
  const [dismissedAttempt, setDismissedAttempt] = useState<number>();
  const current = draft?.attempt === state.attempt ? draft : state;
  const feedback = dismissedAttempt !== state.attempt;
  const conflict = feedback && state.conflict && state.confirmed;
  const countError = feedback ? state.countError : undefined;
  const noteError = feedback ? state.noteError : undefined;
  const warning = exceedsReportCapacity(current.count, state.capacity);
  const number = new Intl.NumberFormat(locale);
  const countDescription = ["count-help", countError && "count-error", warning && "report-capacity-warning"]
    .filter(Boolean).join(" ");

  function resetDraft() {
    setDraft({ attempt: state.attempt, count: state.confirmed ? String(state.confirmed.count) : "", note: state.confirmed?.note ?? "" });
    setDismissedAttempt(state.attempt);
    countField.current?.focus();
  }

  useEffect(() => {
    if (state.attempt > 0) summary.current?.focus();
  }, [state.attempt]);

  return (
    <form action={formAction} className={styles["report__form"]}>
      <div className={styles["report__panel"]}>
        <fieldset key={state.attempt} disabled={pending}>
          <div className={styles["report__field"]}>
            <label htmlFor="declared-count">{copy.declared}</label>
            <input required id="declared-count" name="count" type="text" inputMode="numeric" ref={countField}
              value={current.count} onChange={(event) => setDraft({ attempt: state.attempt, count: event.target.value, note: current.note })}
              aria-invalid={countError ? true : undefined} aria-describedby={countDescription} />
            {countError && <p id="count-error">{countError}</p>}
          </div>
          <p id="count-help" className={styles["report__muted"]}>{copy.help}</p>
          {warning && state.capacity !== null && (
            <p id="report-capacity-warning" className={styles["report__warning"]}>
              {copy.capacityWarning.replace("{count}", number.format(Number(current.count))).replace("{capacity}", number.format(state.capacity))}
            </p>
          )}
          <div className={styles["report__field"]}>
            <label htmlFor="report-note">{copy.note}</label>
            <textarea id="report-note" name="note" rows={4} maxLength={500}
              value={current.note} onChange={(event) => setDraft({ attempt: state.attempt, count: current.count, note: event.target.value })}
              aria-invalid={noteError ? true : undefined} aria-describedby={noteError ? "note-help note-error" : "note-help"} />
            <p id="note-help" className={styles["report__muted"]}>{copy.noteHelp}</p>
            {noteError && <p id="note-error">{noteError}</p>}
          </div>
        </fieldset>
        <div className={styles["report__actions"]}>
          {conflict && (
            <section className={styles["report__conflict"]} aria-labelledby="report-conflict" tabIndex={-1}
              ref={(node) => { summary.current = node; }}>
              <h2 id="report-conflict">{copy.conflict}</h2>
              <dl className={styles["report__comparison"]}>
                <div><dt>{copy.savedValue}</dt><dd>{number.format(conflict.count)}</dd>
                  {conflict.note && <dd>{conflict.note}</dd>}</div>
                <div><dt>{copy.draftValue}</dt><dd>{current.count || "—"}</dd>
                  {current.note && <dd>{current.note}</dd>}</div>
              </dl>
            </section>
          )}
          <button className={styles["report__save"]} disabled={pending} type="submit" name="resolution" value={conflict ? "review" : "save"}>
            {pending ? copy.saving : conflict ? copy.saveMine : state.confirmed ? copy.saveChanges : submitLabel}
            <span aria-hidden="true">→</span>
          </button>
          {(conflict || state.confirmed) && (
            <button type="button" className={styles["report__reset"]} disabled={pending} onClick={resetDraft}>
              {conflict ? copy.useSaved : copy.cancelEdit}
            </button>
          )}
          {feedback && state.message && <p role="alert" ref={(node) => { summary.current = node; }} tabIndex={-1}>{state.message}</p>}
          {feedback && state.saved && <p role="status">{copy.saved}</p>}
        </div>
      </div>
      <ReportCount confirmedCount={state.confirmed ? String(state.confirmed.count) : ""} copy={copy} />
    </form>
  );
}
