"use server";

import { localizedCatalogPath } from "@/i18n/routing";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { requireOrganizer } from "@/auth/organizer";
import { captureProductEvents } from "@/events/posthog";
import { submitRegistrationReport } from "@/events/submit-report.mts";
import { supabaseReportWriter } from "@/events/supabase-report";
import { getReportCopy } from "@/i18n/reports";
import type { ReportSnapshot } from "@/events/report.mts";
import { exceedsReportCapacity } from "@/events/report-count.mts";

export type ReportState = {
  count: string; note: string; attempt: number;
  confirmed: ReportSnapshot | null; capacity: number | null;
  conflict?: boolean; saved?: boolean;
  message?: string; countError?: string; noteError?: string;
};

export async function saveReport(id: string, previous: ReportState, formData: FormData): Promise<ReportState> {
  const { auth, locale } = await requireOrganizer();
  const reportCopy = getReportCopy(locale);
  const count = formData.get("count");
  const note = formData.get("note");
  const state = {
    count: typeof count === "string" ? count.slice(0, 100) : "",
    note: typeof note === "string" ? note.slice(0, 501) : "",
    attempt: previous.attempt + 1,
    confirmed: previous.confirmed,
    capacity: previous.capacity,
    conflict: previous.conflict && formData.get("resolution") === "review",
  };
  const result = await submitRegistrationReport(id, state, previous.confirmed?.version ?? null, supabaseReportWriter(auth));
  if (result.status === "invalid") {
    return {
      ...state,
      message: reportCopy.invalid,
      countError: result.invalidCount ? reportCopy.invalidCount : undefined,
      noteError: result.invalidNote ? reportCopy.invalidNote : undefined,
    };
  }
  if (!("report" in result)) {
    return { ...state, message: result.status === "unavailable" ? reportCopy.unavailable : reportCopy.failed };
  }
  if (result.status === "conflict") {
    return { ...state, confirmed: result.report, capacity: result.capacity, conflict: true };
  }

  if (result.status === "created") {
    after(() => captureProductEvents([{
      event: "registration_report_submitted",
      properties: { event_id: id, declared_count: result.report.count },
    }]));
  }
  if (result.capacity !== previous.capacity && exceedsReportCapacity(state.count, result.capacity)) {
    return {
      ...state, count: String(result.report.count), note: result.report.note ?? "",
      confirmed: result.report, capacity: result.capacity, conflict: false, saved: true,
    };
  }
  redirect(localizedCatalogPath(locale, "/organizer?status=report-saved"));
}
