import { localizedCatalogPath } from "@/i18n/routing";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOrganizer } from "@/auth/organizer";
import { readReportPage } from "@/events/supabase-report";
import { getEventCopy } from "@/i18n/events";
import { getReportCopy } from "@/i18n/reports";
import { getCatalogCopy } from "@/i18n/catalog";
import { getAuthMessages } from "@/i18n/auth.mts";
import styles from "../../../reports.module.css";
import { saveReport } from "./actions";
import { ReportForm } from "./report-form";

export default async function ReportPage({ params }: PageProps<"/organizer/events/[id]/report">) {
  const { auth, locale } = await requireOrganizer();
  const reportCopy = getReportCopy(locale);
  const catalogCopy = getCatalogCopy(locale);
  const { declared, help, note, noteHelp, pending, saving, summary, confirmed,
    capacityWarning, conflict, savedValue, draftValue, useSaved, saveMine, cancelEdit, saved, failed } = reportCopy;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" });
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const result = await readReportPage(auth, id);
  if (result.status === "missing") notFound();
  const event = result.status === "found" ? result.event : null;
  const isEditing = event !== null && event.report !== null;

  return (
    <main className={styles.report} lang={locale}>
      <a href={localizedCatalogPath(locale, "/organizer")} className={styles["report__back"]}><span aria-hidden="true">←</span> {reportCopy.back}</a>
      <header className={styles["report__heading"]}>
        <p className={styles["report__kicker"]}>{getAuthMessages(locale).organizer}</p>
        <h1>{event?.reportOpen ? (isEditing ? reportCopy.edit : reportCopy.create) : reportCopy.title}</h1>
        {event && <p className={styles["report__muted"]}>{event.title}</p>}
      </header>
      {!event ? (
        <div className={styles["report__panel"]} role="alert">
          <p>{getEventCopy(locale).loadError}</p>
          <a href={localizedCatalogPath(locale, `/organizer/events/${id}/report`)}>{catalogCopy.retry}</a>
        </div>
      ) : event.reportOpen ? (
        <ReportForm copy={{ declared, help, note, noteHelp, pending, saving, summary, confirmed,
          capacityWarning, conflict, savedValue, draftValue, useSaved, saveMine, cancelEdit, saved, failed,
          saveChanges: reportCopy.saveChanges }}
          locale={locale}
          submitLabel={isEditing ? reportCopy.saveChanges : reportCopy.submit}
          action={saveReport.bind(null, id)} initial={{
            count: event.report ? String(event.report.count) : "",
            note: event.report?.note ?? "",
            confirmed: event.report,
            capacity: event.capacity,
            attempt: 0,
          }} />
      ) : (
        <p className={styles["report__panel"]}>{reportCopy.opens(date.format(new Date(event.opensOn)), event.timeZone)}</p>
      )}
    </main>
  );
}
