import { localizedCatalogPath } from "@/i18n/routing";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOrganizer } from "@/auth/organizer";
import type { EventValues } from "@/events/form-state";
import { readEventForEditing } from "@/events/supabase-event-writer";
import { countryCodes, formatLocalStart, timeZones } from "@/events/validation.mts";
import { getEventCopy } from "@/i18n/events";
import { getCatalogCopy } from "@/i18n/catalog";
import { getAuthMessages } from "@/i18n/auth.mts";
import { getReportCopy } from "@/i18n/reports";
import type { CatalogLocale } from "@/i18n/routing";
import { saveEvent } from "./actions";
import { EventForm } from "./event-form";
import styles from "./events.module.css";

function countryOptions(locale: CatalogLocale) {
  const regions = new Intl.DisplayNames(locale, { type: "region" });
  return countryCodes.map((value) => ({ value, label: regions.of(value) ?? value }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

const zones = timeZones.map((value) => ({ value, label: value }));

export async function Editor({ id }: { id?: string }) {
  const { auth, organizerId, locale } = await requireOrganizer();
  if (id && !z.uuid().safeParse(id).success) notFound();

  const gamesQuery = auth.from("games").select("id,name").eq("is_active", true).order("sort_order").order("name");
  const eventQuery = id
    ? readEventForEditing(auth, organizerId, id)
    : Promise.resolve({ data: null, error: null, lock: undefined });
  const [games, event] = await Promise.all([gamesQuery, eventQuery]);
  const loadError = Boolean(games.error || event.error);
  if (id && !loadError && (!event.data || event.data.cancelled_at)) notFound();

  const copy = getEventCopy(locale);
  const catalogCopy = getCatalogCopy(locale);
  const row = event.data;
  const values: EventValues = row ? {
    title: row.title, game_id: row.game_id, localStart: formatLocalStart(row.starts_at, row.time_zone),
    time_zone: row.time_zone, country_code: row.country_code, format: row.format,
    capacity: String(row.capacity), registration_url: row.registration_url, description: row.description,
  } : {
    title: "", game_id: "", localStart: "", time_zone: "Europe/Rome", country_code: "IT",
    format: "", capacity: "", registration_url: "", description: "",
  };
  const gameOptions = (games.data ?? []).map(({ id, name }) => ({ value: id, label: name }));
  if (row && !gameOptions.some(({ value }) => value === row.game_id)) {
    gameOptions.unshift({ value: row.game_id, label: copy.gameUnavailable });
  }
  const mode = id ? "edit" : "create";
  const lock = event.lock;
  const originalSchedule = row ? { localStart: values.localStart, time_zone: values.time_zone } : undefined;

  const retryHref = localizedCatalogPath(locale, id ? `/organizer/events/${id}` : "/organizer/events/new");
  const form = loadError ? (
    <div role="alert"><p>{copy.loadError}</p><a href={retryHref}>{catalogCopy.retry}</a></div>
  ) : (
    <EventForm mode={mode} initial={{ values, attempt: 0, scheduleLock: lock }}
      copy={{ labels: copy.labels, choose: copy.choose, pending: mode === "create" && locale === "en" ? "Publishing…" : copy.pending, publish: copy.publish, save: copy.save, scheduleStarted: copy.scheduleStarted, scheduleReported: copy.scheduleReported }}
      action={saveEvent.bind(null, mode, id ?? randomUUID(), originalSchedule)}
      options={{
        game_id: gameOptions, country_code: countryOptions(locale), time_zone: zones,
        format: [
          { value: "online", label: copy.online },
          { value: "in_person", label: copy.in_person },
        ],
      }}
    />
  );
  const back = localizedCatalogPath(locale, "/organizer");

  if (mode === "create") {
    return (
      <main className={styles.createPage} lang={locale}>
        <a className={styles.createBack} href={back}><span aria-hidden="true">←</span> {copy.back}</a>
        <section className={styles.createPanel} aria-labelledby="create-event">
          <h1 id="create-event">{copy.create}</h1>
          {form}
        </section>
      </main>
    );
  }

  return (
    <main className={styles.editPage} lang={locale}>
      <a className={styles.createBack} href={back}><span aria-hidden="true">←</span> {copy.back}</a>
      <header className={styles.editHeading}>
        <p>{getAuthMessages(locale).organizer}</p>
        <h1>{copy.edit}</h1>
        {row && <p className={styles.editEventTitle}>{row.title}</p>}
      </header>
      <div className={styles.editPanel}>
        {lock === "scheduleReported" && (
          <a className={styles.createBack} href={localizedCatalogPath(locale, `/organizer/events/${id}/report`)}>
            {getReportCopy(locale).edit}
          </a>
        )}
        {form}
      </div>
    </main>
  );
}
