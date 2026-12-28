import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOrganizer } from "@/auth/organizer";
import { dashboardRows } from "@/events/report.mts";
import { eventCopy } from "@/i18n/events";
import { defaultLocale } from "@/i18n/messages.mts";
import { reportCopy } from "@/i18n/reports";
import styles from "../../../reports.module.css";
import { saveReport } from "./actions";
import { ReportForm } from "./report-form";

const date = new Intl.DateTimeFormat(defaultLocale, { dateStyle: "long", timeZone: "UTC" });

export default async function ReportPage({ params }: PageProps<"/organizer/events/[id]/report">) {
  const { auth } = await requireOrganizer();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [result, report] = await Promise.all([
    auth.rpc("organizer_dashboard", { target_event: id }),
    auth.from("registration_reports").select("note").eq("event_id", id).maybeSingle(),
  ]);
  const parsed = dashboardRows.safeParse(result.data);
  const event = parsed.success ? parsed.data[0] : undefined;
  const failed = Boolean(result.error || report.error || !parsed.success);
  if (!event && !failed) notFound();

  return (
    <main className={styles.page}>
      <Link href="/organizer" className={styles.back}>{reportCopy.back}</Link>
      <h1>{reportCopy.title}</h1>
      {failed || !event ? <p role="alert">{eventCopy.loadError}</p> : (
        <>
          <h2>{event.title}</h2>
          {event.report_open ? (
            <ReportForm action={saveReport.bind(null, id)} initial={{
              count: event.declared_count === null ? "" : String(event.declared_count),
              note: report.data?.note ?? "",
              attempt: 0,
            }} />
          ) : <p className={styles.muted}>{reportCopy.opens(date.format(new Date(event.opens_on)), event.time_zone)}</p>}
        </>
      )}
    </main>
  );
}
