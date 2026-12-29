import { localizedCatalogPath } from "@/i18n/routing";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOrganizer } from "@/auth/organizer";
import type { EventValues } from "@/events/form-state";
import { countryCodes, formatLocalStart, timeZones } from "@/events/validation.mts";
import { eventCopy } from "@/i18n/events";
import { defaultLocale } from "@/i18n/messages.mts";
import { saveEvent } from "./actions";
import { EventForm } from "./event-form";
import styles from "./events.module.css";

const regionNames = new Intl.DisplayNames(defaultLocale, { type: "region" });
const countries = countryCodes.map((value) => ({ value, label: regionNames.of(value) ?? value }))
  .sort((a, b) => a.label.localeCompare(b.label, defaultLocale));
const zones = timeZones.map((value) => ({ value, label: value }));

export async function Editor({ id }: { id?: string }) {
  const { auth, organizerId, locale } = await requireOrganizer();
  if (id && !z.uuid().safeParse(id).success) notFound();

  const gamesQuery = auth.from("games").select("id,name").eq("is_active", true).order("sort_order").order("name");
  const eventQuery = id
    ? auth.from("events").select("title,game_id,starts_at,time_zone,country_code,format,capacity,registration_url,description")
      .eq("id", id).eq("organizer_id", organizerId).maybeSingle()
    : Promise.resolve({ data: null, error: null });
  const [games, event] = await Promise.all([gamesQuery, eventQuery]);
  const loadError = Boolean(games.error || event.error);
  if (id && !loadError && !event.data) notFound();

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
    gameOptions.unshift({ value: row.game_id, label: eventCopy.gameUnavailable });
  }
  const mode = id ? "edit" : "create";

  return (
    <main className={styles.page}>
      <a className="underline" href={localizedCatalogPath(locale, "/organizer")}>{eventCopy.back}</a>
      <h1>{id ? eventCopy.edit : eventCopy.create}</h1>
      {loadError ? <p role="alert">{eventCopy.loadError}</p> : (
        <EventForm mode={mode} initial={{ values, attempt: 0 }}
          action={saveEvent.bind(null, mode, id ?? randomUUID())}
          options={{
            game_id: gameOptions, country_code: countries, time_zone: zones,
            format: [
              { value: "online", label: eventCopy.online },
              { value: "in_person", label: eventCopy.in_person },
            ],
          }}
        />
      )}
    </main>
  );
}
