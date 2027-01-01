import type { SupabaseClient } from "@supabase/supabase-js";
import type { EventWriter } from "./save-event.mts";
import { scheduleLock } from "./lifecycle.mts";

export async function readEventForEditing(auth: SupabaseClient, organizerId: string, id: string) {
  const { data, error } = await auth.from("events")
    .select("title,game_id,starts_at,time_zone,country_code,format,capacity,registration_url,description,cancelled_at,registration_reports(event_id)")
    .eq("id", id).eq("organizer_id", organizerId).maybeSingle();
  const report = data?.registration_reports;
  const hasReport = Array.isArray(report) ? report.length > 0 : Boolean(report);
  return { data, error, lock: data ? scheduleLock(data.starts_at, hasReport, Date.now()) : undefined };
}

export function supabaseEventWriter(auth: SupabaseClient, organizerId: string): EventWriter {
  return async (mode, id, event) => {
    const result = mode === "create"
      ? await auth.from("events").upsert(
        { ...event, id, organizer_id: organizerId }, { onConflict: "id", ignoreDuplicates: true },
      ).select("id").maybeSingle()
      : await auth.from("events").update(event)
        .eq("id", id).eq("organizer_id", organizerId).select("id").maybeSingle();

    if (result.error?.message === "publication_rate_limit") return { status: "rateLimited" };
    if (result.error?.message === "inactive_event_game") return { status: "gameUnavailable" };
    if (result.error?.message === "event_schedule_started") return { status: "scheduleStarted" };
    if (result.error?.message === "event_schedule_reported") return { status: "scheduleReported" };
    if (result.error?.message === "event_schedule_future") return { status: "pastStart" };
    if (result.error) return { status: "failed" };
    if (mode === "edit" && !result.data) {
      const { data } = await auth.from("events").select("cancelled_at")
        .eq("id", id).eq("organizer_id", organizerId).maybeSingle();
      return { status: data?.cancelled_at ? "cancelled" : "failed" };
    }

    if (mode === "edit") return { status: "saved", secondPublication: false };

    // Confirm ownership even when an idempotent retry inserted no row.
    const { data: ownedEvent } = await auth.from("events").select("id,is_second_publication")
      .eq("id", id).eq("organizer_id", organizerId).maybeSingle();
    if (!ownedEvent) return { status: "failed" };

    return { status: "saved", secondPublication: Boolean(result.data && ownedEvent.is_second_publication) };
  };
}
