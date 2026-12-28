import { createHash } from "node:crypto";
import postgres, { type TransactionSql } from "postgres";

export function openLocalDemoDatabase() {
  // Deliberately ignore DATABASE_URL and remote Supabase configuration.
  return postgres({
    host: "127.0.0.1", port: 54322, database: "postgres",
    username: "postgres", password: "postgres", ssl: false, max: 1, connect_timeout: 5,
  });
}

function demoId(organizerId: string, key: string) {
  const hash = createHash("sha256").update(`bracketly-local-demo:${organizerId}:${key}`).digest();
  hash[6] = (hash[6] & 15) | 64;
  hash[8] = (hash[8] & 63) | 128;
  const id = hash.subarray(0, 16).toString("hex");
  return `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}`;
}

export async function seedDemoEvents(db: TransactionSql, organizerId: string) {
  const [organizer] = await db<{ user_id: string }[]>`
    select user_id from public.organizers where id = ${organizerId}
  `;
  if (!organizer) throw new Error("Organizer not found in local Supabase.");

  const [game] = await db<{ id: string }[]>`
    select id from public.games where slug = 'street-fighter-6' and is_active
  `;
  if (!game) throw new Error("An active Street Fighter 6 entry is required. Run npm run db:seed first.");

  const upcoming = demoId(organizerId, "upcoming");
  const unreported = demoId(organizerId, "unreported");
  const zeroReport = demoId(organizerId, "zero-report");
  const fixtures = [
    { id: upcoming, title: "Demo · Torneo in programma", days: 7 },
    { id: unreported, title: "Demo · Torneo da dichiarare", days: -2 },
    { id: zeroReport, title: "Demo · Torneo con zero iscritti", days: -4 },
  ];

  for (const { id, title, days } of fixtures) {
    const updated = await db`
      insert into public.events
        (id, organizer_id, game_id, title, starts_at, time_zone, country_code, format,
         capacity, registration_url, description, created_at)
      values (
        ${id}, ${organizerId}, ${game.id}, ${title},
        ((((now() at time zone 'Europe/Rome')::date + ${days}::integer) + time '19:00')
          at time zone 'Europe/Rome'),
        'Europe/Rome', 'IT', 'online', 32, 'https://example.com/',
        'Evento dimostrativo per lo sviluppo locale.', now() - interval '2 hours'
      )
      on conflict (id) do update set
        game_id = excluded.game_id, title = excluded.title, starts_at = excluded.starts_at,
        time_zone = excluded.time_zone, country_code = excluded.country_code, format = excluded.format,
        capacity = excluded.capacity, registration_url = excluded.registration_url,
        description = excluded.description
      where events.organizer_id = excluded.organizer_id
      returning id
    `;
    if (!updated.length) throw new Error("An event ID is already owned by another organizer.");
  }

  await db`
    insert into public.event_views (event_id, visitor_hash, src)
    values (${unreported}, repeat('a', 64), 'catalog'), (${unreported}, repeat('b', 64), 'catalog')
    on conflict (event_id, visitor_hash) do nothing
  `;
  await db`
    insert into public.event_clicks (event_id, visitor_hash, src)
    values (${unreported}, repeat('a', 64), 'catalog')
    on conflict (event_id, visitor_hash) do nothing
  `;
  await db`
    delete from public.registration_reports
    where event_id in (${upcoming}, ${unreported})
  `;
  await db`
    insert into public.registration_reports (event_id, reported_by, declared_count, note)
    values (${zeroReport}, ${organizer.user_id}, 0, 'Report dimostrativo locale.')
    on conflict (event_id) do update set
      reported_by = excluded.reported_by, declared_count = excluded.declared_count, note = excluded.note
  `;

  return { upcoming, unreported, zeroReport };
}
