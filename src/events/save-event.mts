import { z } from "zod";
import type { EventSchedule, EventValues } from "./form-state";
import type { ScheduleLock } from "./lifecycle.mts";
import { eventDetailsSchema, eventSchema } from "./validation.mts";

export type EventSaveMode = "create" | "edit";

type EventWriteResult =
  | { status: "saved"; secondPublication: boolean }
  | { status: "failed" | "rateLimited" | "gameUnavailable" | "pastStart" | "cancelled" | ScheduleLock };

export type EventWriter = (
  mode: EventSaveMode,
  id: string,
  event: z.output<typeof eventDetailsSchema> & { starts_at?: string; time_zone?: string },
) => Promise<EventWriteResult>;

export async function saveOrganizerEvent(
  mode: EventSaveMode,
  id: string,
  values: EventValues,
  write: EventWriter,
  originalSchedule?: EventSchedule,
  now = Date.now(),
) {
  if (!z.uuid().safeParse(id).success) return { status: "failed" } as const;

  const scheduleChanged = mode === "create" || !originalSchedule ||
    originalSchedule.localStart !== values.localStart || originalSchedule.time_zone !== values.time_zone;
  const parsed = (scheduleChanged ? eventSchema : eventDetailsSchema).safeParse(values);
  if (!parsed.success) {
    return { status: "invalid", fields: parsed.error.issues.map(({ path }) => path[0]) } as const;
  }
  if ("starts_at" in parsed.data && typeof parsed.data.starts_at === "string" && Date.parse(parsed.data.starts_at) <= now) {
    return { status: "pastStart" } as const;
  }

  return write(mode, id, parsed.data);
}
