import { z } from "zod";
import type { EventValues } from "./form-state";
import { eventSchema } from "./validation.mts";

export type EventSaveMode = "create" | "edit";

type EventWriteResult =
  | { status: "saved"; secondPublication: boolean }
  | { status: "failed" | "rateLimited" | "gameUnavailable" };

export type EventWriter = (
  mode: EventSaveMode,
  id: string,
  event: z.output<typeof eventSchema>,
) => Promise<EventWriteResult>;

export async function saveOrganizerEvent(
  mode: EventSaveMode,
  id: string,
  values: EventValues,
  write: EventWriter,
) {
  if (!z.uuid().safeParse(id).success) return { status: "failed" } as const;

  const parsed = eventSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "invalid", fields: parsed.error.issues.map(({ path }) => path[0]) } as const;
  }
  if (mode === "create" && Date.parse(parsed.data.starts_at) <= Date.now()) {
    return { status: "pastStart" } as const;
  }

  return write(mode, id, parsed.data);
}
