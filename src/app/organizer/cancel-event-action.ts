"use server";

import { requireOrganizerSession } from "@/auth/organizer";
import { cancelOrganizerEvent } from "@/events/cancel-event.mts";
import { supabaseEventCanceller } from "@/events/supabase-cancellation";

export async function cancelEventAction(id: string) {
  const { auth } = await requireOrganizerSession();
  return cancelOrganizerEvent(id, supabaseEventCanceller(auth));
}
