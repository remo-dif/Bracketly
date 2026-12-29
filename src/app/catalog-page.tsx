import Link from "next/link";
import { catalogCountries, catalogPageUrl, type CatalogFilters } from "@/catalog/filters.mts";
import { readCatalog, readCatalogGames, type CatalogGame } from "@/catalog/supabase-catalog";
import { getCatalogCopy, localizedCatalogPath, type CatalogLocale } from "@/i18n/catalog";
import { issueTrackingToken } from "@/events/tracking-token.mts";
import { publicEventPath, registrationPath } from "@/events/public-links.mts";
import { CatalogViewTracker } from "./catalog-view-tracker";
import { FilterSelect } from "./catalog-filter-select";
import { ArcadeHeader, VsPoster } from "./arcade-brand";
import styles from "./catalog.module.css";

type FilterProps = { filters: CatalogFilters; games: CatalogGame[]; locale: CatalogLocale };

function ActiveFilters({ filters, games, locale }: FilterProps) {
  const copy = getCatalogCopy(locale);
  const regions = new Intl.DisplayNames(locale, { type: "region" });
  const filterDate = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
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
          <a className={styles.filterChip} href={localizedCatalogPath(locale, catalogPageUrl({ ...filters, [key]: undefined }, 1))}
            aria-label={copy.removeFilter(key === "date" ? copy.date : copy[key], label)}>
            {label}<span aria-hidden="true">×</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function CatalogFilterForm({ filters, games, locale }: FilterProps) {
  const copy = getCatalogCopy(locale);
  const regions = new Intl.DisplayNames(locale, { type: "region" });
  const countryOptions = catalogCountries.map((value) => ({ value, label: regions.of(value) ?? value }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
  const unknownGame = filters.game && !games.some(({ slug }) => slug === filters.game);

  return (
    <search aria-label={copy.filters}>
      <form className={styles.filters} method="get" action={localizedCatalogPath(locale, "/")} autoComplete="off">
        <label>
          {copy.game}
          <FilterSelect name="game" value={filters.game}>
            <option value="">{copy.all}</option>
            {unknownGame && <option value={filters.game}>{filters.game}</option>}
            {games.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
          </FilterSelect>
        </label>
        <label>
          {copy.country}
          <FilterSelect name="country" value={filters.country}>
            <option value="">{copy.all}</option>
            {countryOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </FilterSelect>
        </label>
        <label>
          {copy.format}
          <FilterSelect name="format" value={filters.format}>
            <option value="">{copy.all}</option>
            <option value="online">{copy.online}</option>
            <option value="in_person">{copy.in_person}</option>
          </FilterSelect>
        </label>
        <label>
          {copy.date}
          <input name="date" type="date" defaultValue={filters.date ?? ""} />
        </label>
        <div className={styles.actions}>
          <button type="submit">{copy.apply}</button>
          <Link className={styles.reset} href={localizedCatalogPath(locale, "/")} prefetch={false}>
            <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24"
              fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 10a8 8 0 1 1 1 7M4 4v6h6" />
            </svg>
            {copy.reset}
          </Link>
        </div>
      </form>
    </search>
  );
}

async function CatalogFiltersSection({ filters, locale }: Omit<FilterProps, "games">) {
  const games = await readCatalogGames().catch(() => null);
  const copy = getCatalogCopy(locale);

  return (
    <>
      {!games && (
        <div className={styles.notice}>
          <p role="alert">{copy.gamesUnavailable}</p>
          <a href={localizedCatalogPath(locale, catalogPageUrl(filters, filters.page))}>{copy.retry}</a>
        </div>
      )}
      <CatalogFilterForm filters={filters} games={games ?? []} locale={locale} />
      <ActiveFilters filters={filters} games={games ?? []} locale={locale} />
    </>
  );
}

async function CatalogResults({ filters, locale }: { filters: CatalogFilters; locale: CatalogLocale }) {
  const copy = getCatalogCopy(locale);
  const regions = new Intl.DisplayNames(locale, { type: "region" });
  const result = await readCatalog(filters).catch(() => null);
  if (!result) {
    return (
      <div className={styles.notice}>
        <p role="alert">{copy.unavailable}</p>
        <a href={localizedCatalogPath(locale, catalogPageUrl(filters, filters.page))}>{copy.retry}</a>
      </div>
    );
  }

  const { events, hasNext } = result;
  const formatters = new Map<string, Intl.DateTimeFormat>();
  const hasFilters = Boolean(filters.game || filters.country || filters.format || filters.date);
  const trackingSecret = process.env.SUPABASE_SECRET_KEY ? process.env.TRACKING_SECRET : undefined;
  const trackingTokens = new Map(events.map(({ id }) =>
    [id, trackingSecret ? issueTrackingToken(id, trackingSecret) : undefined]));
  function formatStart(instant: string, timeZone: string) {
    let formatter = formatters.get(timeZone);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(locale, {
        timeZone, weekday: "short", day: "numeric", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit",
      });
      formatters.set(timeZone, formatter);
    }
    return formatter.format(new Date(instant));
  }

  return (
    <>
      {events.length ? (
        <ul className={styles.cards} role="list">
          {events.map((event) => {
            const token = trackingTokens.get(event.id);
            return (
              <li key={event.id}>
                <article className={styles.card} data-event-id={event.id} data-view-token={token}>
                  <header className={styles.cardHeader}>
                    <p className={styles.game}>{event.games.name}</p>
                    <h2><Link href={localizedCatalogPath(locale, publicEventPath(event.id))} prefetch={false}>{event.title}</Link></h2>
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
                    <a className={styles.registration} href={registrationPath(event.id, "catalog", token, locale)}
                      referrerPolicy="no-referrer" aria-label={copy.registerFor(event.title)}>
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
          {filters.page > 1 && <a href={localizedCatalogPath(locale, catalogPageUrl(filters, events.length ? filters.page - 1 : 1))}>
            {events.length ? copy.back : copy.first}
          </a>}
          {hasNext && <a href={localizedCatalogPath(locale, catalogPageUrl(filters, filters.page + 1))}>{copy.next}</a>}
        </nav>
      )}
    </>
  );
}

export function CatalogPage({ filters, locale }: { filters: CatalogFilters; locale: CatalogLocale }) {
  const copy = getCatalogCopy(locale);
  const alternate = locale === "it" ? "en" : "it";
  return (
    <div className={styles.shell}>
      <ArcadeHeader area="catalog" locale={locale} alternateHref={localizedCatalogPath(alternate, catalogPageUrl(filters, filters.page))} />
      <main className={styles.main}>
        <div className={styles.hero}>
          <h1>{copy.titleLead} <em>{copy.titleAccent}</em></h1>
          <VsPoster className={styles.poster} />
        </div>
        <CatalogFiltersSection filters={filters} locale={locale} />
        <CatalogResults filters={filters} locale={locale} />
      </main>
    </div>
  );
}
