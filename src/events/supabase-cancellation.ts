import type { SupabaseClient } from "@supabase/supabase-js";
import { cancellationOutcome, type EventCanceller } from "./cancel-event.mts";

export function supabaseEventCanceller(auth: SupabaseClient): EventCanceller {
  return async (id) => {
    const { data, error } = await auth.rpc("cancel_event", { target_event: id });
    const outcome = cancellationOutcome.safeParse(data);
    return error || !outcome.success ? "failed" : outcome.data;
  };
}
