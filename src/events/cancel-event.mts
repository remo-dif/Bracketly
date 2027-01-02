import { z } from "zod";

export const cancellationOutcome = z.enum([
  "cancelled", "already_cancelled", "unavailable", "already_started", "report_exists", "failed",
]);
export type CancellationOutcome = z.infer<typeof cancellationOutcome>;
export type EventCanceller = (id: string) => Promise<CancellationOutcome>;

export async function cancelOrganizerEvent(id: string, cancel: EventCanceller): Promise<CancellationOutcome> {
  if (!z.uuid().safeParse(id).success) return "unavailable";
  return cancel(id);
}
