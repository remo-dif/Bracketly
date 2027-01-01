"use server";

import { localizedCatalogPath } from "@/i18n/routing";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireOrganizer } from "@/auth/organizer";
import { eventFields, type EventField, type EventFormState, type EventValues } from "@/events/form-state";
import { saveOrganizerEvent, type EventSaveMode } from "@/events/save-event.mts";
import { supabaseEventWriter } from "@/events/supabase-event-writer";
import { captureProductEvents } from "@/events/posthog";
import { getEventCopy } from "@/i18n/events";

export async function saveEvent(
  mode: EventSaveMode, id: string, previous: EventFormState, formData: FormData,
): Promise<EventFormState> {
  const { auth, organizerId, locale } = await requireOrganizer();
  const copy = getEventCopy(locale);
  const values = Object.fromEntries(eventFields.map((field) => {
    const value = formData.get(field);
    return [field, typeof value === "string" ? value.slice(0, 4096) : ""];
  })) as EventValues;
  const state = { values, attempt: previous.attempt + 1 };
  const result = await saveOrganizerEvent(mode, id, values, supabaseEventWriter(auth, organizerId));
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

  if (result.status === "rateLimited") return { ...state, message: copy.rateLimited };
  if (result.status === "gameUnavailable") {
    return { ...state, errors: { game_id: copy.gameUnavailable }, message: copy.invalid };
  }
  if (result.status !== "saved") return { ...state, message: copy.error };
  if (result.secondPublication) {
    after(() => captureProductEvents([{ event: "second_event_published", properties: { event_id: id } }]));
  }

  redirect(localizedCatalogPath(locale, `/organizer?status=${mode === "create" ? "published" : "saved"}`));
}
