import type { CatalogLocale } from "@/i18n/routing";
import { localizedCatalogPath, settingsPath } from "@/i18n/routing";
import { getAuthMessages } from "@/i18n/auth.mts";
import { getEventCopy } from "@/i18n/events";
import { getReportCopy } from "@/i18n/reports";
import { getCancellationCopy } from "@/i18n/event-cancellation";
import { CancelEventControl } from "./cancel-event-control";
import { getCatalogCopy } from "@/i18n/catalog";
import { type dashboardRows } from "@/events/report.mts";
import { VsPoster } from "../arcade-brand";
import { getSettingsCopy } from "@/i18n/settings";
import styles from "./dashboard.module.css";

function dashboardUrl(page: number) {
  return page > 1 ? `/organizer?page=${page}` : "/organizer";
}

export function DashboardView({ locale, status, currentPage, events, failed, hasNext, trackingUnavailable, signOut }: {
  locale: CatalogLocale;
  status?: string | string[];
  currentPage: number;
  events: typeof dashboardRows._output;
  failed: boolean;
  hasNext: boolean;
  trackingUnavailable: boolean;
  signOut: () => Promise<void>;
}) {
  const authMessages = getAuthMessages(locale);
  const settingsCopy = getSettingsCopy(locale);
  const eventCopy = getEventCopy(locale);
  const reportCopy = getReportCopy(locale);
  const cancellation = getCancellationCopy(locale);
  const titleBreak = reportCopy.dashboardTitle.indexOf(" ");
  const catalogCopy = getCatalogCopy(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" });
  const number = new Intl.NumberFormat(locale);
  const pendingReports = events.filter((event) => event.report_open && event.declared_count === null);
  const totals = events.reduce((sum, event) => ({
    views: sum.views + event.views,
    clicks: sum.clicks + event.clicks,
    declared: sum.declared + (event.declared_count ?? 0),
    reports: sum.reports + Number(event.declared_count !== null),
  }), { views: 0, clicks: 0, declared: 0, reports: 0 });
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
        <div className={styles.dashboard__heroActions}>
          <a className={styles.dashboard__settingsLink} href={localizedCatalogPath(locale, settingsPath)}>
            {settingsCopy.title}
          </a>
          <form action={signOut}>
            <button className={styles.logout} type="submit">{authMessages.logout}</button>
          </form>
        </div>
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
        <section className={styles["dashboard-summary"]} aria-labelledby="reach-summary">
          <div className={styles["dashboard-summary__heading"]}>
            <h2 id="reach-summary" className={styles["dashboard-summary__title"]}>{reportCopy.reachSummary}</h2>
            <p className={styles["dashboard-summary__scope"]}>{reportCopy.pageEventCount(events.length)}</p>
          </div>
          <dl className={styles["dashboard-summary__metrics"]}>
            <div className={`${styles["dashboard-summary__card"]} ${styles["dashboard-summary__card--featured"]}`}>
              <dt className={styles["dashboard-summary__label"]}>
                {reportCopy.attributed}
                <svg className={styles["dashboard-summary__icon"]} aria-hidden="true" width="18" height="18"
                  viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                  <circle cx="10" cy="7" r="3" />
                  <path d="M4 20v-2a6 6 0 0 1 12 0v2m1-16a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2" />
                </svg>
              </dt>
              <dd className={totals.reports ? styles["dashboard-summary__value"] : styles["dashboard-summary__empty"]}>
                {totals.reports ? number.format(totals.declared) : reportCopy.noDeclarations}
              </dd>
              <dd className={styles["dashboard-summary__coverage"]}>
                {reportCopy.reportedEvents(totals.reports, events.length)}
              </dd>
            </div>
            <div className={styles["dashboard-summary__card"]}>
              <dt className={styles["dashboard-summary__label"]}>
                {reportCopy.views}
                <svg className={styles["dashboard-summary__icon"]} aria-hidden="true" width="18" height="18"
                  viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                  <path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Z" />
                  <circle cx="12" cy="12" r="2.5" />
                </svg>
              </dt>
              <dd className={styles["dashboard-summary__value"]}>{number.format(totals.views)}</dd>
            </div>
            <div className={styles["dashboard-summary__card"]}>
              <dt className={styles["dashboard-summary__label"]}>
                {reportCopy.clicks}
                <svg className={styles["dashboard-summary__icon"]} aria-hidden="true" width="18" height="18"
                  viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round">
                  <path d="m5 3 14 9-6 1.5-2.5 6L5 3Z" />
                </svg>
              </dt>
              <dd className={styles["dashboard-summary__value"]}>{number.format(totals.clicks)}</dd>
            </div>
          </dl>
          <p className={styles["dashboard-summary__help"]}>{reportCopy.reachHelp}</p>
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
          {failed ? (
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
    </main>
  );
}
