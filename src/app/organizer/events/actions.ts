"use server";

import { localizedCatalogPath } from "@/i18n/routing";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { requireOrganizer } from "@/auth/organizer";
import { eventFields, type EventField, type EventFormState, type EventValues } from "@/events/form-state";
import { eventSchema } from "@/events/validation.mts";
import { captureProductEvents } from "@/events/posthog";
import { eventCopy, getNewEventCopy } from "@/i18n/events";

export async function saveEvent(
  mode: "create" | "edit", id: string, previous: EventFormState, formData: FormData,
): Promise<EventFormState> {
  const { auth, organizerId, locale } = await requireOrganizer();
  const copy = mode === "create" ? getNewEventCopy(locale) : eventCopy;
  const values = Object.fromEntries(eventFields.map((field) => {
    const value = formData.get(field);
    return [field, typeof value === "string" ? value.slice(0, 4096) : ""];
  })) as EventValues;
  const state = { values, attempt: previous.attempt + 1 };
  if (!z.uuid().safeParse(id).success) return { ...state, message: copy.error };

  const parsed = eventSchema.safeParse(values);
  if (!parsed.success) {
    const errors: EventFormState["errors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as EventField;
      if (eventFields.includes(field)) errors[field] = copy.errors[field];
    }
    return { ...state, errors, message: copy.invalid };
  }

  if (mode === "create" && Date.parse(parsed.data.starts_at) <= Date.now()) {
    return { ...state, errors: { localStart: copy.future }, message: copy.invalid };
  }

  const result = mode === "create"
    ? await auth.from("events").upsert(
      { ...parsed.data, id, organizer_id: organizerId }, { onConflict: "id", ignoreDuplicates: true },
    ).select("id").maybeSingle()
    : await auth.from("events").update(parsed.data)
      .eq("id", id).eq("organizer_id", organizerId).select("id").maybeSingle();

  if (result.error?.message === "publication_rate_limit") return { ...state, message: copy.rateLimited };
  if (result.error?.message === "inactive_event_game") {
    return { ...state, errors: { game_id: copy.gameUnavailable }, message: copy.invalid };
  }
  if (result.error || (mode === "edit" && !result.data)) return { ...state, message: copy.error };

  if (mode === "create") {
    const { data: ownedEvent } = await auth.from("events").select("id,is_second_publication")
      .eq("id", id).eq("organizer_id", organizerId).maybeSingle();
    if (!ownedEvent) return { ...state, message: copy.error };
    if (result.data && ownedEvent.is_second_publication) {
      after(() => captureProductEvents([{ event: "second_event_published", properties: { event_id: id } }]));
    }
  }

  redirect(localizedCatalogPath(locale, `/organizer?status=${mode === "create" ? "published" : "saved"}`));
}
