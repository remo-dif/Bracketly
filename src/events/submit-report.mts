import { z } from "zod";
import { reportSchema } from "./report.mts";

type ReportInput = { count: string; note: string };
export type ReportWriter = (eventId: string, count: number, note: string | null) =>
  Promise<"created" | "updated" | "failed">;

export async function submitRegistrationReport(eventId: string, input: ReportInput, write: ReportWriter) {
  if (!z.uuid().safeParse(eventId).success) return { status: "failed" } as const;

  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "invalid",
      invalidCount: parsed.error.issues.some(({ path }) => path[0] === "count"),
      invalidNote: parsed.error.issues.some(({ path }) => path[0] === "note"),
    } as const;
  }

  const result = await write(eventId, parsed.data.count, parsed.data.note);
  if (result === "failed") return { status: "failed" } as const;
  return { status: "saved", created: result === "created", count: parsed.data.count } as const;
}
