"use server";

import { localizedCatalogPath } from "@/i18n/routing";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireOrganizer } from "@/auth/organizer";
import { eventFields, type EventField, type EventFormState, type EventSchedule, type EventValues } from "@/events/form-state";
import { saveOrganizerEvent, type EventSaveMode } from "@/events/save-event.mts";
import { supabaseEventWriter } from "@/events/supabase-event-writer";
import { captureProductEvents } from "@/events/posthog";
import { getEventCopy } from "@/i18n/events";
import { getCancellationCopy } from "@/i18n/event-cancellation";
import { formatLocalStart } from "@/events/validation.mts";
import { publishDuplicateEvent } from "@/events/duplicate-event.mts";
import { inspectDuplicationIntent } from "@/events/supabase-event-duplication";

export async function saveEvent(
  mode: EventSaveMode, id: string, originalSchedule: EventSchedule | undefined,
  duplication: { sourceId: string; organizerId: string } | undefined,
  previous: EventFormState, formData: FormData,
): Promise<EventFormState> {
  const { auth, organizerId, locale } = await requireOrganizer();
  const copy = getEventCopy(locale);
  const values = Object.fromEntries(eventFields.map((field) => {
    const value = formData.get(field);
    if (value === null && originalSchedule && (field === "localStart" || field === "time_zone")) {
      return [field, originalSchedule[field]];
    }
    return [field, typeof value === "string" ? value.slice(0, 4096) : ""];
  })) as EventValues;
  const state = { values, attempt: previous.attempt + 1, scheduleLock: previous.scheduleLock };
  if (duplication && (mode !== "create" || duplication.organizerId !== organizerId)) {
    return { ...state, message: copy.duplicateUnavailable };
  }
  const persist = () => saveOrganizerEvent(mode, id, values, supabaseEventWriter(auth, organizerId), originalSchedule);
  const result = duplication
    ? await publishDuplicateEvent(duplication.sourceId, id,
      (sourceId, eventId) => inspectDuplicationIntent(auth, organizerId, sourceId, eventId), persist)
    : await persist();
  if (result.status === "sourceUnavailable") return { ...state, message: copy.duplicateUnavailable };
  if (result.status === "invalid") {
    const errors: EventFormState["errors"] = {};
    for (const key of result.fields) {
      const field = key as EventField;
      if (eventFields.includes(field)) errors[field] = copy.errors[field];
    }
    return { ...state, errors, message: copy.invalid };
  }

  if (result.status === "pastStart") {
    return { ...state, errors: { localStart: copy.future }, message: copy.invalid };
  }
  if (result.status === "scheduleStarted" || result.status === "scheduleReported") {
    const { data: currentSchedule } = await auth.from("events").select("starts_at,time_zone")
      .eq("id", id).eq("organizer_id", organizerId).maybeSingle();
    const schedule = currentSchedule ? {
      localStart: formatLocalStart(currentSchedule.starts_at, currentSchedule.time_zone),
      time_zone: currentSchedule.time_zone,
    } : originalSchedule;
    return {
      ...state, values: { ...values, ...schedule },
      scheduleLock: result.status, message: copy.scheduleRejected,
    };
  }

  if (result.status === "rateLimited") return { ...state, message: copy.rateLimited };
  if (result.status === "cancelled") return { ...state, message: getCancellationCopy(locale).notice };
  if (result.status === "gameUnavailable") {
    return { ...state, errors: { game_id: copy.gameUnavailable }, message: copy.invalid };
  }
  if (result.status !== "saved") return { ...state, message: copy.error };
  if (result.secondPublication) {
    after(() => captureProductEvents([{ event: "second_event_published", properties: { event_id: id } }]));
  }

  redirect(localizedCatalogPath(locale, `/organizer?status=${mode === "create" ? "published" : "saved"}`));
}
