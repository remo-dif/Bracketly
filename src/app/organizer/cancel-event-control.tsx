"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { useRouter } from "next/navigation";
import type { CancellationOutcome } from "@/events/cancel-event.mts";
import type { CancellationCopy } from "@/i18n/event-cancellation";
import { cancelEventAction } from "./cancel-event-action";
import styles from "./dashboard.module.css";

export function CancelEventControl({ id, title, schedule, copy }: {
  id: string;
  title: string;
  schedule: string;
  copy: CancellationCopy;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const safeAction = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const labelId = useId();
  const descriptionId = useId();
  const [outcome, submit, pending] = useActionState<CancellationOutcome | null, FormData>(async () => {
    try {
      return await cancelEventAction(id);
    } catch {
      return "failed";
    }
  }, null);
  const confirmed = outcome === "cancelled" || outcome === "already_cancelled";

  useEffect(() => {
    if (!confirmed) return;
    dialog.current?.close();
    document.getElementById(`organizer-event-${id}`)?.focus();
    router.refresh();
  }, [confirmed, id, router]);

  return (
    <>
      <button ref={trigger} className={styles.cancelAction} type="button" disabled={confirmed} onClick={() => {
        dialog.current?.showModal();
        safeAction.current?.focus();
      }}>{copy.action}</button>
      {confirmed && <span role="status">{copy.notice}</span>}
      <dialog ref={dialog} className={styles.cancelDialog} aria-labelledby={labelId}
        aria-describedby={descriptionId} onCancel={(event) => {
          if (pending) event.preventDefault();
        }} onClose={() => {
          if (!confirmed) trigger.current?.focus();
        }}>
        <h2 id={labelId}>{copy.title}</h2>
        <p><strong>{title}</strong> · {schedule}</p>
        <p id={descriptionId}>{copy.description}</p>
        {outcome && outcome !== "cancelled" && outcome !== "already_cancelled" && !pending && (
          <p role="alert">{copy[outcome]}</p>
        )}
        {pending && <p role="status">{copy.pending}</p>}
        <form action={submit} className={styles.cancelButtons} aria-busy={pending}>
          <button ref={safeAction} type="button" disabled={pending} onClick={() => dialog.current?.close()}>
            {copy.keep}
          </button>
          <button type="submit" disabled={pending || confirmed}>{copy.confirm}</button>
        </form>
      </dialog>
    </>
  );
}
