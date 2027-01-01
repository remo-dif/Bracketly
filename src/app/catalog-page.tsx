import Link from "next/link";
import { catalogCountries, catalogPageUrl, type CatalogFilters } from "@/catalog/filters.mts";
import { readCatalog, readCatalogGames, type CatalogGame } from "@/catalog/supabase-catalog";
import { getCatalogCopy, localizedCatalogPath, type CatalogLocale } from "@/i18n/catalog";
import { getLandingCopy } from "@/i18n/landing";
import { issueTrackingToken } from "@/events/tracking-token.mts";
import { publicEventPath } from "@/events/public-links.mts";
import { EventViewTracker } from "./event-view-tracker";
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
            <option value="">{copy.allGames}</option>
            {unknownGame && <option value={filters.game}>{filters.game}</option>}
            {games.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
          </FilterSelect>
        </label>
        <label>
          {copy.country}
          <FilterSelect name="country" value={filters.country}>
            <option value="">{copy.allCountries}</option>
            {countryOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </FilterSelect>
        </label>
        <label>
          {copy.format}
          <FilterSelect name="format" value={filters.format}>
            <option value="">{copy.allFormats}</option>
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
    <section aria-labelledby="catalog-results">
      <header className={styles.resultsHeading}>
        <h2 id="catalog-results">{copy.upcoming}</h2>
        <p>{copy.tournamentCount(events.length, hasNext || filters.page > 1)}</p>
      </header>
      {events.length ? (
        <ul className={styles.cards} role="list">
          {events.map((event) => {
            const token = trackingTokens.get(event.id);
            const detailsHref = localizedCatalogPath(locale, publicEventPath(event.id));
            const gameMark = event.games.name.trim().split(/\s+/).slice(0, 4)
              .map((word) => word[0]).join("");
            const gameTone = Array.from(event.games.name).reduce((sum, char) => sum + char.codePointAt(0)!, 0) % 3;
            return (
              <li key={event.id}>
                <article className={styles.card} data-tone={gameTone} data-event-id={event.id} data-view-token={token}>
                  <div className={styles.cardBody}>
                    <span className={styles.gameMark} aria-hidden="true">{gameMark}</span>
                    <header className={styles.cardHeader}>
                      <p className={styles.game}>{event.games.name}</p>
                      <h3><Link href={detailsHref} prefetch={false}>{event.title}</Link></h3>
                    </header>
                    <ul className={styles.schedule} role="list">
                      <li>
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18" /></svg>
                        <time dateTime={event.starts_at}>{formatStart(event.starts_at, event.time_zone)}</time>
                        <span className={styles.timeZone}>{event.time_zone}</span>
                      </li>
                      <li>
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>
                        {regions.of(event.country_code) ?? event.country_code}
                      </li>
                    </ul>
                  </div>
                  <footer className={styles.cardFooter}>
                    <span className={styles.formatBadge}>{copy[event.format]}</span>
                    <Link className={styles.cardDetails} href={detailsHref} prefetch={false} aria-label={copy.detailsFor(event.title)}>
                      {copy.eventDetails}<span aria-hidden="true">→</span>
                    </Link>
                  </footer>
                </article>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={styles.notice} role="status">{filters.page > 1 ? copy.noPage : hasFilters ? copy.noMatches : copy.empty}</p>
      )}
      {trackingSecret && events.length > 0 && <EventViewTracker key={catalogPageUrl(filters, filters.page)} />}
      {(filters.page > 1 || hasNext) && (
        <nav className={styles.pagination} aria-label={copy.pagination}>
          {filters.page > 1 && <a href={localizedCatalogPath(locale, catalogPageUrl(filters, events.length ? filters.page - 1 : 1))}>
            {events.length ? copy.back : copy.first}
          </a>}
          {hasNext && <a href={localizedCatalogPath(locale, catalogPageUrl(filters, filters.page + 1))}>{copy.next}</a>}
        </nav>
      )}
    </section>
  );
}

export function CatalogPage({ filters, locale }: { filters: CatalogFilters; locale: CatalogLocale }) {
  const copy = getCatalogCopy(locale);
  const alternate = locale === "it" ? "en" : "it";
  return (
    <div className={styles.shell}>
      <ArcadeHeader area="catalog" locale={locale} alternateHref={localizedCatalogPath(alternate, catalogPageUrl(filters, filters.page))} />
      <main className={styles.main}>
        <header className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.heroKicker}>{copy.heroKicker}</p>
            <h1>{copy.titleLead} <span>{copy.titleSubject}</span> <em>{copy.titleAccent}</em></h1>
          </div>
          <VsPoster className={styles.poster} />
        </header>
        <CatalogFiltersSection filters={filters} locale={locale} />
        <CatalogResults filters={filters} locale={locale} />
        <footer className={styles.about}>
          <a href={localizedCatalogPath(locale, "/welcome")}>{getLandingCopy(locale).about}</a>
        </footer>
      </main>
    </div>
  );
}
