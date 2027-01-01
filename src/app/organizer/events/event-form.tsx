"use client";

import { useActionState, useEffect, useRef, type ComponentProps } from "react";
import { eventFields, type EventField, type EventFormState } from "@/events/form-state";
import type { eventCopy } from "@/i18n/events";
import styles from "./events.module.css";

export type Option = { value: string; label: string };
const inputOptions: Partial<Record<EventField, ComponentProps<"input">>> = {
  title: { maxLength: 120 },
  localStart: { type: "datetime-local" },
  capacity: { type: "number", min: 1, max: 2147483647, step: 1 },
  registration_url: { type: "url", maxLength: 2048 },
};

export function EventForm({ action, initial, options, mode, copy, hints }: {
  action: (previous: EventFormState, data: FormData) => Promise<EventFormState>;
  initial: EventFormState;
  options: Partial<Record<EventField, Option[]>>;
  mode: "create" | "edit";
  hints?: Partial<Record<EventField, string>>;
  copy: Pick<typeof eventCopy, "labels" | "choose" | "pending" | "publish" | "save" | "scheduleStarted" | "scheduleReported">;
}) {
  const [state, formAction, pending] = useActionState(action, initial);
  const summary = useRef<HTMLParagraphElement>(null);
  const lock = state.scheduleLock ?? initial.scheduleLock;

  useEffect(() => {
    if (state.attempt > 0) summary.current?.focus();
  }, [state.attempt]);

  const submit = (
    <button className={mode === "edit" ? styles.editSave : "auth-button"} disabled={pending} type="submit">
      {pending ? copy.pending : mode === "create" ? copy.publish : copy.save}
      {mode === "edit" && <span aria-hidden="true">→</span>}
    </button>
  );

  return (
    <form action={formAction} className={styles.form} aria-busy={pending}>
      {state.message && <p ref={summary} tabIndex={-1} role="alert">{state.message}</p>}
      {lock && <p id="event-schedule-lock" className={styles.scheduleNotice}>{copy[lock]}</p>}
      <fieldset key={state.attempt} disabled={pending} className={styles.fields}>
        {eventFields.map((field) => {
          const error = state.errors?.[field];
          const hint = hints?.[field];
          const locked = Boolean(lock && (field === "localStart" || field === "time_zone"));
          const describedBy = [error && `${field}-error`, hint && `${field}-hint`, locked && "event-schedule-lock"]
            .filter(Boolean).join(" ");
          const attrs = {
            id: field,
            name: field,
            required: true,
            defaultValue: state.values[field],
            "aria-invalid": error ? true : undefined,
            "aria-describedby": describedBy || undefined,
          };
          const choices = options[field];
          return (
            <div className={styles.field} data-field={field} key={field}>
              <label htmlFor={field}>{copy.labels[field]}</label>
              {locked ? (
                <input {...attrs} name={undefined} readOnly {...inputOptions[field]} />
              ) : choices ? (
                <select {...attrs}>
                  <option value="">{copy.choose}</option>
                  {choices.map(({ value, label }) => <option value={value} key={value}>{label}</option>)}
                </select>
              ) : field === "description" ? (
                <textarea {...attrs} rows={4} maxLength={500} />
              ) : (
                <input {...attrs} {...inputOptions[field]} />
              )}
              {hint && <small id={`${field}-hint`} className={styles.fieldHint}>{hint}</small>}
              {error && <span id={`${field}-error`}>{error}</span>}
            </div>
          );
        })}
      </fieldset>
      {mode === "edit" ? <div className={styles.editActions}>{submit}</div> : submit}
    </form>
  );
}
