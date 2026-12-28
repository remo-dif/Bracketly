import Link from "next/link";
import { requireOrganizer } from "@/auth/organizer";
import { authMessages } from "@/i18n/auth.mts";
import { eventCopy } from "@/i18n/events";
import { reportCopy } from "@/i18n/reports";
import { dashboardMaxPage, dashboardPage, dashboardPageSize, dashboardRows } from "@/events/report.mts";
import { defaultLocale } from "@/i18n/messages.mts";
import { signOut } from "../login/actions";
import styles from "./reports.module.css";

const date = new Intl.DateTimeFormat(defaultLocale, { dateStyle: "long", timeZone: "UTC" });
const number = new Intl.NumberFormat(defaultLocale);

function dashboardUrl(page: number) {
  return page > 1 ? `/organizer?page=${page}` : "/organizer";
}

export default async function Organizer({ searchParams }: PageProps<"/organizer">) {
  const { auth } = await requireOrganizer();
  const { status, page } = await searchParams;
  const currentPage = dashboardPage(page);
  const result = await auth.rpc("organizer_dashboard", { page_offset: (currentPage - 1) * dashboardPageSize });
  const parsed = dashboardRows.safeParse(result.data);
  const events = parsed.success ? parsed.data.slice(0, dashboardPageSize) : [];
  const hasNext = parsed.success && parsed.data.length > dashboardPageSize && currentPage < dashboardMaxPage;
  const dateTimes = new Map<string, Intl.DateTimeFormat>();
  function displayStart(start: string, zone: string) {
    let formatter = dateTimes.get(zone);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(defaultLocale, { dateStyle: "medium", timeStyle: "short", timeZone: zone });
      dateTimes.set(zone, formatter);
    }
    return formatter.format(new Date(start));
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>{authMessages.organizer}</h1>
        <form action={signOut}>
          <button className="auth-button" type="submit">{authMessages.logout}</button>
        </form>
      </header>
      {status === "logout-failed" && <p role="alert">{authMessages.logoutFailed}</p>}
      {status === "published" && <p role="status">{eventCopy.published}</p>}
      {status === "saved" && <p role="status">{eventCopy.saved}</p>}
      {status === "report-saved" && <p role="status">{reportCopy.saved}</p>}
      <section aria-labelledby="own-events">
        <div className={styles.header}>
          <h2 id="own-events">{eventCopy.list}</h2>
          <Link className="auth-button inline-flex items-center" href="/organizer/events/new">{eventCopy.create}</Link>
        </div>
        {result.error || !parsed.success ? <p role="alert">{eventCopy.loadError}</p> : !events.length ? (
          <p>{currentPage === 1 ? eventCopy.empty : reportCopy.noPage}</p>
        ) : (
          <ul className={styles.events} role="list">
            {events.map((event) => (
              <li key={event.id}>
                <article className={styles.card}>
                  <h3>{event.title}</h3>
                  <time dateTime={event.starts_at}>{displayStart(event.starts_at, event.time_zone)} · {event.time_zone}</time>
                  <dl className={styles.metrics}>
                    <div><dt>{reportCopy.views}</dt><dd>{number.format(event.views)}</dd></div>
                    <div><dt>{reportCopy.clicks}</dt><dd>{number.format(event.clicks)}</dd></div>
                    <div className={styles.declared}><dt>{reportCopy.declared}</dt>
                      <dd className={event.declared_count === null ? styles.missing : undefined}>
                        {event.declared_count === null
                          ? event.report_open ? reportCopy.pending : reportCopy.missing
                          : number.format(event.declared_count)}
                      </dd>
                    </div>
                  </dl>
                  <div className={styles.actions}>
                    {event.report_open ? (
                      <Link href={`/organizer/events/${event.id}/report`} prefetch={false}
                        aria-label={reportCopy.registrationLink(event.title, event.declared_count !== null)}>
                        {event.declared_count === null ? reportCopy.create : reportCopy.edit}
                      </Link>
                    ) : <p className={styles.muted}>{reportCopy.opens(date.format(new Date(event.opens_on)), event.time_zone)}</p>}
                    <Link href={`/organizer/events/${event.id}`} prefetch={false}>{eventCopy.edit}</Link>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
        {(currentPage > 1 || hasNext) && (
          <nav aria-label={reportCopy.pagination} className={styles.pagination}>
            {currentPage > 1 && <Link prefetch={false} href={dashboardUrl(currentPage - 1)}>{reportCopy.previous}</Link>}
            {hasNext && <Link prefetch={false} href={dashboardUrl(currentPage + 1)}>{reportCopy.next}</Link>}
          </nav>
        )}
      </section>
    </main>
  );
}
