"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireOrganizer } from "@/auth/organizer";
import { captureProductEvents } from "@/events/posthog";
import { reportSchema } from "@/events/report.mts";
import { reportCopy } from "@/i18n/reports";

export type ReportState = { count: string; note: string; attempt: number; message?: string; countError?: string; noteError?: string };

export async function saveReport(id: string, previous: ReportState, formData: FormData): Promise<ReportState> {
  const { auth } = await requireOrganizer();
  const count = formData.get("count");
  const note = formData.get("note");
  const state = {
    count: typeof count === "string" ? count.slice(0, 100) : "",
    note: typeof note === "string" ? note.slice(0, 501) : "",
    attempt: previous.attempt + 1,
  };
  if (!z.uuid().safeParse(id).success) return { ...state, message: reportCopy.failed };

  const parsed = reportSchema.safeParse(state);
  if (!parsed.success) {
    return {
      ...state,
      message: reportCopy.invalid,
      countError: parsed.error.issues.some((issue) => issue.path[0] === "count") ? reportCopy.invalidCount : undefined,
      noteError: parsed.error.issues.some((issue) => issue.path[0] === "note") ? reportCopy.invalidNote : undefined,
    };
  }
  const result = await auth.rpc("save_registration_report", {
    target_event: id,
    report_count: parsed.data.count,
    report_note: parsed.data.note,
  });
  if (result.error) return { ...state, message: reportCopy.failed };

  if (result.data === true) {
    after(() => captureProductEvents([{
      event: "registration_report_submitted",
      properties: { event_id: id, declared_count: parsed.data.count },
    }]));
  }
  redirect("/organizer?status=report-saved");
}
