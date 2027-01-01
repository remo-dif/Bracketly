import { localizedCatalogPath, settingsPath } from "@/i18n/routing";
import { requireOrganizerProfile, requireOrganizerSession } from "@/auth/organizer";
import { getAuthMessages } from "@/i18n/auth.mts";
import { getEventCopy } from "@/i18n/events";
import { getReportCopy } from "@/i18n/reports";
import { getCancellationCopy } from "@/i18n/event-cancellation";
import { CancelEventControl } from "./cancel-event-control";
import { getCatalogCopy } from "@/i18n/catalog";
import { dashboardMaxPage, dashboardPage, dashboardPageSize, dashboardRows } from "@/events/report.mts";
import { VsPoster } from "../arcade-brand";
import { signOut } from "../login/actions";
import { getDeletionCopy } from "@/i18n/account-deletion";
import styles from "./dashboard.module.css";

function dashboardUrl(page: number) {
  return page > 1 ? `/organizer?page=${page}` : "/organizer";
}

export default async function Organizer({ searchParams }: PageProps<"/organizer">) {
  const session = await requireOrganizerSession();
  const { auth, locale } = session;
  const authMessages = getAuthMessages(locale);
  const accountCopy = getDeletionCopy(locale);
  const eventCopy = getEventCopy(locale);
  const reportCopy = getReportCopy(locale);
  const cancellation = getCancellationCopy(locale);
  const titleBreak = reportCopy.dashboardTitle.indexOf(" ");
  const catalogCopy = getCatalogCopy(locale);
  const trackingUnavailable = !process.env.SUPABASE_SECRET_KEY || !process.env.TRACKING_SECRET;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" });
  const number = new Intl.NumberFormat(locale);
  const { status, page } = await searchParams;
  const currentPage = dashboardPage(page);
  const result = await auth.rpc("organizer_dashboard", { page_offset: (currentPage - 1) * dashboardPageSize });
  const parsed = dashboardRows.safeParse(result.data);
  // Owned rows prove membership. An empty page may also mean the profile is missing.
  if (!result.error && parsed.success && parsed.data.length === 0) {
    await requireOrganizerProfile(session);
  }
  const events = parsed.success ? parsed.data.slice(0, dashboardPageSize) : [];
  const pendingReports = events.filter((event) => event.report_open && event.declared_count === null);
  const totals = events.reduce((sum, event) => ({
    views: sum.views + event.views,
    clicks: sum.clicks + event.clicks,
    declared: sum.declared + (event.declared_count ?? 0),
    reports: sum.reports + Number(event.declared_count !== null),
  }), { views: 0, clicks: 0, declared: 0, reports: 0 });
  const hasNext = parsed.success && parsed.data.length > dashboardPageSize && currentPage < dashboardMaxPage;
  const dateTimes = new Map<string, Intl.DateTimeFormat>();
  function displayStart(start: string, zone: string) {
    let formatter = dateTimes.get(zone);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: zone });
      dateTimes.set(zone, formatter);
    }
    return formatter.format(new Date(start));
  }

  return (
    <main className={styles.page} lang={locale}>
      <header className={styles.hero}>
        <p className={styles.kicker}>{reportCopy.dashboardKicker}</p>
        <form className={styles.logoutForm} action={signOut}>
          <button className={styles.logout} type="submit">{authMessages.logout}</button>
        </form>
        <div className={styles.heroContent}>
          <h1>{reportCopy.dashboardTitle.slice(0, titleBreak)} <span>{reportCopy.dashboardTitle.slice(titleBreak + 1)}</span></h1>
          <p className={styles.heroDescription}>{reportCopy.dashboardIntro}</p>
        </div>
        <a className={styles.create} href={localizedCatalogPath(locale, "/organizer/events/new")}>
          <span aria-hidden="true">+</span> {eventCopy.create}
        </a>
        <VsPoster className={styles.poster} />
      </header>
      {status === "logout-failed" && <p role="alert">{authMessages.logoutFailed}</p>}
      {status === "published" && <p role="status">{eventCopy.published}</p>}
      {status === "saved" && <p role="status">{eventCopy.saved}</p>}
      {status === "report-saved" && <p role="status">{reportCopy.saved}</p>}
      {trackingUnavailable && <p role="alert">{reportCopy.trackingUnavailable}</p>}
      {events.length > 0 && (
        <section className={styles.impact} aria-labelledby="reach-summary">
          <div className={styles.impactHeading}>
            <h2 id="reach-summary">{reportCopy.reachSummary}</h2>
            <p className={styles.muted}>{reportCopy.pageEventCount(events.length)}</p>
          </div>
          <dl className={styles.impactMetrics}>
            <div className={styles.impactReported}>
              <dt>{reportCopy.attributed}</dt>
              <dd className={totals.reports ? styles.metricValue : `${styles.metricValue} ${styles.noReport}`}>
                {totals.reports ? number.format(totals.declared) : reportCopy.noDeclarations}
              </dd>
              <dd className={styles.coverage}>{reportCopy.reportedEvents(totals.reports, events.length)}</dd>
            </div>
            <div>
              <dt>{reportCopy.views}</dt>
              <dd className={styles.metricValue}>{number.format(totals.views)}</dd>
            </div>
            <div>
              <dt>{reportCopy.clicks}</dt>
              <dd className={styles.metricValue}>{number.format(totals.clicks)}</dd>
            </div>
          </dl>
          <p className={styles.impactHelp}>{reportCopy.reachHelp}</p>
        </section>
      )}
      <div className={styles.dashboardBody}>
        <section className={styles.section} aria-labelledby="own-events">
          <div className={styles.sectionHeader}>
            <h2 id="own-events">{eventCopy.list}</h2>
            {events.length > 0 && (
              <p className={styles.summary}>{reportCopy.eventCount(events.length)}</p>
            )}
          </div>
          {result.error || !parsed.success ? (
            <div className={styles.notice} role="alert">
              <p>{eventCopy.loadError}</p>
              <a href={localizedCatalogPath(locale, dashboardUrl(currentPage))}>{catalogCopy.retry}</a>
            </div>
          ) : !events.length ? (
            currentPage === 1 ? (
              <div className={styles.notice}>
                <p>{eventCopy.empty}</p>
                <a href={localizedCatalogPath(locale, "/organizer/events/new")}>{eventCopy.create}</a>
              </div>
            ) : <p className={styles.notice}>{reportCopy.noPage}</p>
          ) : (
            <ul className={styles.events} role="list">
              {events.map((event) => (
                <li key={event.id}>
                  <article className={styles.card} data-report-due={event.report_open && event.declared_count === null}>
                    <div className={styles.cardContent}>
                      <header className={styles.eventHeading}>
                        <span className={styles.reportState}>
                          {event.cancelled_at ? cancellation.status : event.declared_count !== null ? reportCopy.reportSubmitted
                            : event.report_open ? reportCopy.reportsToSubmit : reportCopy.reportLocked}
                        </span>
                        <h3 id={`organizer-event-${event.id}`} tabIndex={-1}>{event.title}</h3>
                        <time dateTime={event.starts_at}>{displayStart(event.starts_at, event.time_zone)} · {event.time_zone}</time>
                      </header>
                      <dl className={styles.metrics}>
                        <div><dt>{reportCopy.declared}</dt>
                          <dd className={event.declared_count === null ? styles.missing : undefined}>
                            {event.declared_count === null
                              ? event.report_open ? reportCopy.pending : reportCopy.missing
                              : number.format(event.declared_count)}
                          </dd>
                        </div>
                        <div><dt>{reportCopy.views}</dt><dd>{number.format(event.views)}</dd></div>
                        <div><dt>{reportCopy.clicks}</dt><dd>{number.format(event.clicks)}</dd></div>
                      </dl>
                    </div>
                    <footer className={styles.actions}>
                      {!event.cancelled_at && (
                        <>
                          {event.report_open ? (
                            <a href={localizedCatalogPath(locale, `/organizer/events/${event.id}/report`)}
                              className={styles.reportAction}
                              aria-label={reportCopy.registrationLink(event.title, event.declared_count !== null)}>
                              {event.declared_count === null ? reportCopy.create : reportCopy.edit}
                            </a>
                          ) : <p className={styles.muted}>{reportCopy.opens(date.format(new Date(event.opens_on)), event.time_zone)}</p>}
                          <a className={styles.editAction} href={localizedCatalogPath(locale, `/organizer/events/${event.id}`)}
                            aria-label={`${eventCopy.edit}: ${event.title}`}>{eventCopy.edit}</a>
                          {event.can_cancel && (
                            <CancelEventControl id={event.id} title={event.title}
                              schedule={`${displayStart(event.starts_at, event.time_zone)} · ${event.time_zone}`} copy={cancellation} />
                          )}
                        </>
                      )}
                      <a className={styles.editAction}
                        href={localizedCatalogPath(locale, `/organizer/events/${event.id}/duplicate${currentPage > 1 ? `?page=${currentPage}` : ""}`)}
                        aria-label={`${eventCopy.duplicate}: ${event.title}`}>{eventCopy.duplicate}</a>
                    </footer>
                  </article>
                </li>
              ))}
            </ul>
          )}
          {(currentPage > 1 || hasNext) && (
            <nav aria-label={reportCopy.pagination} className={styles.pagination}>
              {currentPage > 1 && <a href={localizedCatalogPath(locale, dashboardUrl(currentPage - 1))}>{reportCopy.previous}</a>}
              {hasNext && <a href={localizedCatalogPath(locale, dashboardUrl(currentPage + 1))}>{reportCopy.next}</a>}
            </nav>
          )}
        </section>
        {pendingReports.length > 0 && (
          <aside className={styles.insights} aria-labelledby="pending-reports">
            <h2 id="pending-reports">{reportCopy.pagePendingReports(pendingReports.length)}</h2>
            <ul className={styles.reportQueue} role="list">
              {pendingReports.map((event) => (
                <li key={event.id}>
                  <a href={localizedCatalogPath(locale, `/organizer/events/${event.id}/report`)}>
                    <strong>{event.title}</strong>
                    <span>{reportCopy.create}</span>
                    <span className={styles.queueArrow} aria-hidden="true">→</span>
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
      <section className={styles["dashboard__account"]} aria-labelledby="dashboard-account-settings">
        <div>
          <h2 id="dashboard-account-settings">{accountCopy.settings}</h2>
          <p>{accountCopy.settingsHint}</p>
        </div>
        <a href={localizedCatalogPath(locale, settingsPath)}>{accountCopy.settingsAction}</a>
      </section>
    </main>
  );
}
