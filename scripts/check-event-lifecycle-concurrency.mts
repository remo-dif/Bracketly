import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import postgres from "postgres";

const port = Number(process.argv[2]);
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535 && port !== 54322,
  "Pass the explicit port of a disposable local Supabase database.");
const db = postgres({ host: "127.0.0.1", port, user: "postgres", password: "postgres", database: "postgres", max: 3 });
const userId = randomUUID();
const ownerId = randomUUID();
const gameId = randomUUID();
const eventId = randomUUID();
let allowCommit!: () => void;
let reportInserted!: (pid: number) => void;
let editorReady!: (pid: number) => void;
const commitAllowed = new Promise<void>((resolve) => { allowCommit = resolve; });
const inserted = new Promise<number>((resolve) => { reportInserted = resolve; });
const ready = new Promise<number>((resolve) => { editorReady = resolve; });

try {
  await db.begin(async (sql) => {
    await sql`insert into auth.users (id) values (${userId})`;
    await sql`insert into public.users (id, display_name) values (${userId}, 'Concurrency fixture')`;
    await sql`insert into public.organizers (id, user_id, display_name) values (${ownerId}, ${userId}, 'Concurrency fixture')`;
    await sql`insert into public.games (id, slug, name) values (${gameId}, ${gameId}, 'Concurrency fixture')`;
    await sql`insert into public.events
      (id, organizer_id, game_id, title, starts_at, time_zone, country_code, format, capacity, registration_url, description)
      values (${eventId}, ${ownerId}, ${gameId}, 'Concurrency fixture', now() - interval '2 days',
        'UTC', 'IT', 'online', 32, 'https://example.com/signup', 'Fixture')`;
  });
  const [before] = await db`select starts_at, time_zone from public.events where id = ${eventId}`;
  const report = db.begin(async (sql) => {
    await sql`set local role authenticated`;
    await sql`select set_config('request.jwt.claim.sub', ${userId}, true)`;
    const [row] = await sql`select public.save_registration_report(${eventId}, 0, null, null)->>'status' as status, pg_backend_pid() as pid`;
    assert.equal(row.status, "created");
    reportInserted(row.pid);
    await commitAllowed;
  });
  const holdingReport = Promise.race([
    inserted,
    report.then(() => { throw new Error("Report transaction finished before the editor started."); }),
  ]);
  const editor = db.begin(async (sql) => {
    await holdingReport;
    await sql`set local role authenticated`;
    await sql`set local statement_timeout = '10s'`;
    await sql`select set_config('request.jwt.claim.sub', ${userId}, true)`;
    const [{ pid }] = await sql`select pg_backend_pid() as pid`;
    editorReady(pid);
    await sql`update public.events set starts_at = now() + interval '7 days' where id = ${eventId}`;
  });
  const outcome = editor.then(
    () => null,
    (error: unknown) => error,
  );
  try {
    const [holder, waiter] = await Promise.race([
      Promise.all([holdingReport, ready]),
      outcome.then(() => { throw new Error("The editor finished before lock observation began."); }),
    ]);
    let blocked = false;
    const deadline = Date.now() + 5000;
    do {
      const [row] = await db`select ${holder}::integer = any(pg_blocking_pids(${waiter})) as blocked`;
      blocked = row.blocked;
      if (!blocked) await delay(25);
    } while (!blocked && Date.now() < deadline);
    assert.ok(blocked, "The schedule edit must wait for the reporting transaction.");
  } finally {
    allowCommit();
    await report;
  }
  assert.match(String(await outcome), /event_schedule_reported/);
  const rows = await db`select e.starts_at, e.time_zone, r.declared_count
    from public.events e join public.registration_reports r on r.event_id = e.id where e.id = ${eventId}`;
  assert.deepEqual([...rows], [{ ...before, declared_count: 0 }]);
  console.log("The schedule update waited for the report, was rejected, and left both rows intact.");
} finally {
  await db`delete from auth.users where id = ${userId}`;
  await db`delete from public.games where id = ${gameId}`;
  await db.end();
}
