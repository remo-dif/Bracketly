import Link from "next/link";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "@fontsource-variable/inter/wght.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import { catalogCountries, catalogPageUrl, parseCatalogFilters, type CatalogFilters } from "@/catalog/filters.mts";
import { readCatalog, type CatalogGame } from "@/catalog/supabase-catalog";
import { authMessages } from "@/i18n/auth.mts";
import { catalogCopy as copy } from "@/i18n/catalog";
import { defaultLocale } from "@/i18n/messages.mts";
import { issueTrackingToken } from "@/events/tracking-token.mts";
import { CatalogViewTracker } from "./catalog-view-tracker";
import styles from "./catalog.module.css";

const regions = new Intl.DisplayNames(defaultLocale, { type: "region" });
const countryOptions = catalogCountries.map((value) => ({ value, label: regions.of(value) ?? value }))
  .sort((a, b) => a.label.localeCompare(b.label, defaultLocale));
const filterDate = new Intl.DateTimeFormat(defaultLocale, { dateStyle: "medium", timeZone: "UTC" });

function ActiveFilters({ filters, games }: { filters: CatalogFilters; games: CatalogGame[] }) {
  const active = [
    { key: "game", value: filters.game, label: games.find(({ slug }) => slug === filters.game)?.name ?? filters.game },
    { key: "country", value: filters.country, label: filters.country && (regions.of(filters.country) ?? filters.country) },
    { key: "format", value: filters.format, label: filters.format && copy[filters.format] },
    { key: "date", value: filters.date, label: filters.date && filterDate.format(new Date(filters.date)) },
  ] as const;
  if (!active.some(({ value }) => value)) return null;

  return (
    <ul className={styles.activeFilters} role="list" aria-label={copy.activeFilters}>
      {active.map(({ key, value, label }) => value && label && (
        <li key={key}>
          <a className={styles.filterChip} href={catalogPageUrl({ ...filters, [key]: undefined }, 1)}
            aria-label={copy.removeFilter(key === "date" ? copy.date : copy[key], label)}>
            {label}<span aria-hidden="true">×</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function CatalogFilterForm({ filters, games }: { filters: CatalogFilters; games: CatalogGame[] }) {
  const unknownGame = filters.game && !games.some(({ slug }) => slug === filters.game);

  return (
    <search aria-label={copy.filters}>
      <form className={styles.filters} method="get" action="/" autoComplete="off">
        <label>
          {copy.game}
          <select name="game" defaultValue={filters.game ?? ""}>
            <option value="">{copy.all}</option>
            {unknownGame && <option value={filters.game}>{filters.game}</option>}
            {games.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
          </select>
        </label>
        <label>
          {copy.country}
          <select name="country" defaultValue={filters.country ?? ""}>
            <option value="">{copy.all}</option>
            {countryOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>
          {copy.format}
          <select name="format" defaultValue={filters.format ?? ""}>
            <option value="">{copy.all}</option>
            <option value="online">{copy.online}</option>
            <option value="in_person">{copy.in_person}</option>
          </select>
        </label>
        <label>
          {copy.date}
          <input name="date" type="date" defaultValue={filters.date ?? ""} />
        </label>
        <div className={styles.actions}>
          <button type="submit">{copy.apply}</button>
          <Link href="/" prefetch={false}>{copy.reset}</Link>
        </div>
      </form>
    </search>
  );
}

async function CatalogResults({ filters }: { filters: CatalogFilters }) {
  const result = await readCatalog(filters).catch(() => null);
  if (!result) {
    return (
      <div className={styles.notice}>
        <p role="alert">{copy.unavailable}</p>
        <a href={catalogPageUrl(filters, filters.page)}>{copy.retry}</a>
      </div>
    );
  }

  const { games, events, hasNext } = result;
  const gameNames = new Map(games.map(({ id, name }) => [id, name]));
  const formatters = new Map<string, Intl.DateTimeFormat>();
  const hasFilters = Boolean(filters.game || filters.country || filters.format || filters.date);
  const trackingSecret = process.env.SUPABASE_SECRET_KEY ? process.env.TRACKING_SECRET : undefined;
  const trackingTokens = new Map(events.map(({ id }) =>
    [id, trackingSecret ? issueTrackingToken(id, trackingSecret) : undefined]));
  function formatStart(instant: string, timeZone: string) {
    let formatter = formatters.get(timeZone);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(defaultLocale, {
        timeZone, weekday: "short", day: "numeric", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit",
      });
      formatters.set(timeZone, formatter);
    }
    return formatter.format(new Date(instant));
  }

  return (
    <>
      <CatalogFilterForm filters={filters} games={games} />
      <ActiveFilters filters={filters} games={games} />
      {events.length ? (
        <ul className={styles.cards} role="list">
          {events.map((event) => {
            const token = trackingTokens.get(event.id);
            return (
              <li key={event.id}>
                <article className={styles.card} data-event-id={event.id} data-view-token={token}>
                  <header className={styles.cardHeader}>
                    <p className={styles.game}>{gameNames.get(event.game_id)}</p>
                    <h2>{event.title}</h2>
                  </header>
                  <p className={styles.schedule}>
                    <time dateTime={event.starts_at}>{formatStart(event.starts_at, event.time_zone)}</time>
                    <span>{event.time_zone}</span>
                  </p>
                  <ul className={styles.details} role="list">
                    <li>{regions.of(event.country_code) ?? event.country_code}</li>
                    <li>{copy[event.format]}</li>
                    <li>{copy.capacity(event.capacity)}</li>
                  </ul>
                  <p className={styles.description}>{event.description}</p>
                  <footer className={styles.cardFooter}>
                    <a className={styles.registration} href={`/go/${event.id}?${new URLSearchParams({
                      src: "catalog",
                      ...(token ? { t: token } : {}),
                    })}`} referrerPolicy="no-referrer" aria-label={copy.registerFor(event.title)}>
                      {copy.register}<span aria-hidden="true">↗</span>
                    </a>
                  </footer>
                </article>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={styles.notice} role="status">{filters.page > 1 ? copy.noPage : hasFilters ? copy.noMatches : copy.empty}</p>
      )}
      {trackingSecret && events.length > 0 && <CatalogViewTracker key={catalogPageUrl(filters, filters.page)} />}
      {(filters.page > 1 || hasNext) && (
        <nav className={styles.pagination} aria-label={copy.pagination}>
          {filters.page > 1 && <a href={catalogPageUrl(filters, events.length ? filters.page - 1 : 1)}>
            {events.length ? copy.back : copy.first}
          </a>}
          {hasNext && <a href={catalogPageUrl(filters, filters.page + 1)}>{copy.next}</a>}
        </nav>
      )}
    </>
  );
}

export default async function CatalogPage({ searchParams }: PageProps<"/">) {
  const filters = parseCatalogFilters(await searchParams);
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link className={styles.brand} href="/" prefetch={false}>Bracketly</Link>
          <Link className={styles.login} href="/login">{authMessages.login}</Link>
        </div>
      </header>
      <main className={styles.main}>
        <div className={styles.hero}>
          <h1>{copy.titleLead} <em>{copy.titleAccent}</em></h1>
        </div>
        <CatalogResults filters={filters} />
      </main>
    </div>
  );
}
