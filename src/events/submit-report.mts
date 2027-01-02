import { z } from "zod";
import { reportSchema, type ReportSnapshot } from "./report.mts";

type ReportInput = { count: string; note: string };
type WriteResult =
  | { status: "created" | "updated" | "unchanged" | "conflict"; report: ReportSnapshot; capacity: number | null }
  | { status: "failed" | "unavailable" };
export type ReportWriter = (eventId: string, count: number, note: string | null, expectedVersion: number | null) =>
  Promise<WriteResult>;

export async function submitRegistrationReport(eventId: string, input: ReportInput, expectedVersion: number | null, write: ReportWriter) {
  if (!z.uuid().safeParse(eventId).success) return { status: "failed" } as const;
  if (expectedVersion !== null && !z.number().int().positive().safeParse(expectedVersion).success) {
    return { status: "failed" } as const;
  }

  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "invalid",
      invalidCount: parsed.error.issues.some(({ path }) => path[0] === "count"),
      invalidNote: parsed.error.issues.some(({ path }) => path[0] === "note"),
    } as const;
  }

  return write(eventId, parsed.data.count, parsed.data.note, expectedVersion);
}
