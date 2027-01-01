import type { SupabaseClient } from "@supabase/supabase-js";
import { dashboardRows } from "./report.mts";
import type { ReportWriter } from "./submit-report.mts";

export async function readReportPage(auth: SupabaseClient, eventId: string) {
  const [dashboard, report] = await Promise.all([
    auth.rpc("organizer_dashboard", { target_event: eventId }),
    auth.from("registration_reports").select("note").eq("event_id", eventId).maybeSingle(),
  ]);
  const parsed = dashboardRows.safeParse(dashboard.data);
  if (dashboard.error || report.error || !parsed.success) return { status: "failed" } as const;

  const event = parsed.data[0];
  if (!event || event.cancelled_at) return { status: "missing" } as const;

  return {
    status: "found",
    event: {
      title: event.title,
      reportOpen: event.report_open,
      opensOn: event.opens_on,
      timeZone: event.time_zone,
      declaredCount: event.declared_count,
      note: report.data?.note ?? "",
    },
  } as const;
}

export function supabaseReportWriter(auth: SupabaseClient): ReportWriter {
  return async (eventId, count, note) => {
    const result = await auth.rpc("save_registration_report", {
      target_event: eventId,
      report_count: count,
      report_note: note,
    });
    if (result.error) return "failed";
    return result.data === true ? "created" : "updated";
  };
}
