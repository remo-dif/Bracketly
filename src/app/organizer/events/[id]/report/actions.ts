"use server";

import { localizedCatalogPath } from "@/i18n/routing";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { requireOrganizer } from "@/auth/organizer";
import { captureProductEvents } from "@/events/posthog";
import { submitRegistrationReport } from "@/events/submit-report.mts";
import { supabaseReportWriter } from "@/events/supabase-report";
import { getReportCopy } from "@/i18n/reports";

export type ReportState = { count: string; note: string; attempt: number; message?: string; countError?: string; noteError?: string };

export async function saveReport(id: string, previous: ReportState, formData: FormData): Promise<ReportState> {
  const { auth, locale } = await requireOrganizer();
  const reportCopy = getReportCopy(locale);
  const count = formData.get("count");
  const note = formData.get("note");
  const state = {
    count: typeof count === "string" ? count.slice(0, 100) : "",
    note: typeof note === "string" ? note.slice(0, 501) : "",
    attempt: previous.attempt + 1,
  };
  const result = await submitRegistrationReport(id, state, supabaseReportWriter(auth));
  if (result.status === "invalid") {
    return {
      ...state,
      message: reportCopy.invalid,
      countError: result.invalidCount ? reportCopy.invalidCount : undefined,
      noteError: result.invalidNote ? reportCopy.invalidNote : undefined,
    };
  }
  if (result.status === "failed") return { ...state, message: reportCopy.failed };

  if (result.created) {
    after(() => captureProductEvents([{
      event: "registration_report_submitted",
      properties: { event_id: id, declared_count: result.count },
    }]));
  }
  redirect(localizedCatalogPath(locale, "/organizer?status=report-saved"));
}
