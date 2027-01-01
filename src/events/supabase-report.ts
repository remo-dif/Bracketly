import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { reportSnapshot } from "./report.mts";
import type { ReportWriter } from "./submit-report.mts";

const capacity = z.number().int().positive().nullable();
const reportPage = z.object({
  title: z.string(),
  time_zone: z.string(),
  opens_on: z.iso.date(),
  report_open: z.boolean(),
  capacity,
  declared_count: z.number().int().nonnegative().nullable(),
  note: z.string().nullable(),
  version: z.number().int().positive().nullable(),
});
const writeResult = reportSnapshot.extend({
  status: z.enum(["created", "updated", "unchanged", "conflict"]),
  capacity,
});

export async function readReportPage(auth: SupabaseClient, eventId: string) {
  const { data, error } = await auth.rpc("read_registration_report", { target_event: eventId }).maybeSingle();
  if (error) return { status: "failed" } as const;
  if (!data) return { status: "missing" } as const;
  const parsed = reportPage.safeParse(data);
  if (!parsed.success) return { status: "failed" } as const;
  const event = parsed.data;
  if ((event.declared_count === null) !== (event.version === null)) return { status: "failed" } as const;

  return {
    status: "found",
    event: {
      title: event.title,
      reportOpen: event.report_open,
      opensOn: event.opens_on,
      timeZone: event.time_zone,
      capacity: event.capacity,
      report: event.version !== null && event.declared_count !== null
        ? { count: event.declared_count, note: event.note, version: event.version } : null,
    },
  } as const;
}

export function supabaseReportWriter(auth: SupabaseClient): ReportWriter {
  return async (eventId, count, note, expectedVersion) => {
    const result = await auth.rpc("save_registration_report", {
      target_event: eventId,
      report_count: count,
      report_note: note,
      expected_version: expectedVersion,
    });
    if (result.error) return { status: result.error.code === "42501" ? "unavailable" : "failed" };
    const parsed = writeResult.safeParse(result.data);
    if (!parsed.success) return { status: "failed" };
    const { status, capacity, ...report } = parsed.data;
    return { status, report, capacity };
  };
}
