import { localizedCatalogPath } from "@/i18n/routing";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOrganizer } from "@/auth/organizer";
import { readReportPage } from "@/events/supabase-report";
import { eventCopy } from "@/i18n/events";
import { defaultLocale } from "@/i18n/messages.mts";
import { reportCopy } from "@/i18n/reports";
import styles from "../../../reports.module.css";
import { saveReport } from "./actions";
import { ReportForm } from "./report-form";

const date = new Intl.DateTimeFormat(defaultLocale, { dateStyle: "long", timeZone: "UTC" });

export default async function ReportPage({ params }: PageProps<"/organizer/events/[id]/report">) {
  const { auth, locale } = await requireOrganizer();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const result = await readReportPage(auth, id);
  if (result.status === "missing") notFound();
  const event = result.status === "found" ? result.event : null;

  return (
    <main className={styles.page}>
      <a href={localizedCatalogPath(locale, "/organizer")} className={styles.back}>{reportCopy.back}</a>
      <h1>{reportCopy.title}</h1>
      {!event ? <p role="alert">{eventCopy.loadError}</p> : (
        <>
          <h2>{event.title}</h2>
          {event.reportOpen ? (
            <ReportForm action={saveReport.bind(null, id)} initial={{
              count: event.declaredCount === null ? "" : String(event.declaredCount),
              note: event.note,
              attempt: 0,
            }} />
          ) : <p className={styles.muted}>{reportCopy.opens(date.format(new Date(event.opensOn)), event.timeZone)}</p>}
        </>
      )}
    </main>
  );
}
