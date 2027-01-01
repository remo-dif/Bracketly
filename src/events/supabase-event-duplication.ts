import type { SupabaseClient } from "@supabase/supabase-js";
import type { DuplicationIntentState } from "./duplicate-event.mts";

export function readEventToDuplicate(auth: SupabaseClient, organizerId: string, id: string) {
  return auth.from("events").select("title,description,game_id,country_code,format,time_zone,capacity")
    .eq("organizer_id", organizerId).eq("id", id).maybeSingle();
}

export async function inspectDuplicationIntent(
  auth: SupabaseClient, organizerId: string, sourceId: string, eventId: string,
): Promise<DuplicationIntentState> {
  const { data, error } = await auth.from("events").select("id")
    .eq("organizer_id", organizerId).in("id", [sourceId, eventId]);
  if (error || !data) return "failed";
  if (!data.some(({ id }) => id === sourceId)) return "sourceUnavailable";
  return data.some(({ id }) => id === eventId) ? "published" : "ready";
}
