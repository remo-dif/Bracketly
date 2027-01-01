import { z } from "zod";
import type { EventValues } from "./form-state";
import type { saveOrganizerEvent } from "./save-event.mts";
import { eventDetailsSchema, timeZones } from "./validation.mts";

type CopyableEvent = Record<
  "title" | "description" | "game_id" | "country_code" | "format" | "time_zone" | "capacity", unknown
>;
const timeZone = z.enum(timeZones);

function validField(schema: z.ZodType, value: unknown): string {
  const parsed = schema.safeParse(value);
  return parsed.success ? String(parsed.data) : "";
}

export function duplicateEventValues(source: CopyableEvent, activeGameIds: readonly string[]): EventValues {
  const fields = eventDetailsSchema.shape;
  const gameId = validField(fields.game_id, source.game_id);
  return {
    title: validField(fields.title, source.title),
    description: validField(fields.description, source.description),
    game_id: activeGameIds.includes(gameId) ? gameId : "",
    country_code: validField(fields.country_code, source.country_code),
    format: validField(fields.format, source.format),
    time_zone: validField(timeZone, source.time_zone),
    capacity: validField(fields.capacity, String(source.capacity)),
    localStart: "",
    registration_url: "",
  };
}

export type DuplicationIntentState = "ready" | "published" | "sourceUnavailable" | "failed";

export async function publishDuplicateEvent(
  sourceId: string,
  eventId: string,
  inspect: (source: string, event: string) => Promise<DuplicationIntentState>,
  publish: () => ReturnType<typeof saveOrganizerEvent>,
) {
  const ids = z.uuid();
  if (sourceId === eventId || !ids.safeParse(sourceId).success || !ids.safeParse(eventId).success) {
    return { status: "sourceUnavailable" } as const;
  }
  const intent = await inspect(sourceId, eventId);
  const alreadyPublished = { status: "saved", secondPublication: false } as const;
  if (intent === "published") return alreadyPublished;
  if (intent !== "ready") return { status: intent } as const;

  const result = await publish();
  if (result.status === "failed" || result.status === "rateLimited" || result.status === "gameUnavailable") {
    // Cover a lost commit response or a concurrent retry hitting a BEFORE INSERT guard.
    if (await inspect(sourceId, eventId) === "published") return alreadyPublished;
  }
  return result;
}
