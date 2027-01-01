import type { ScheduleLock } from "./lifecycle.mts";

export const eventFields = [
  "title", "game_id", "localStart", "time_zone", "country_code", "format",
  "capacity", "registration_url", "description",
] as const;

export type EventField = (typeof eventFields)[number];
export type EventValues = Record<EventField, string>;
export type EventSchedule = Pick<EventValues, "localStart" | "time_zone">;
export type EventFormState = {
  values: EventValues;
  attempt: number;
  errors?: Partial<Record<EventField, string>>;
  message?: string;
  scheduleLock?: ScheduleLock;
};
