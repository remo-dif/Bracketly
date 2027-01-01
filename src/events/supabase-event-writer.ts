import type { SupabaseClient } from "@supabase/supabase-js";
import type { EventWriter } from "./save-event.mts";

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
    if (result.error || (mode === "edit" && !result.data)) return { status: "failed" };

    if (mode === "edit") return { status: "saved", secondPublication: false };

    // Confirm ownership even when an idempotent retry inserted no row.
    const { data: ownedEvent } = await auth.from("events").select("id,is_second_publication")
      .eq("id", id).eq("organizer_id", organizerId).maybeSingle();
    if (!ownedEvent) return { status: "failed" };

    return { status: "saved", secondPublication: Boolean(result.data && ownedEvent.is_second_publication) };
  };
}
