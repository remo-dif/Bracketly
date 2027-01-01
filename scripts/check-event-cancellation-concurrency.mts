import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import postgres, { type TransactionSql } from "postgres";

const port = Number(process.argv[2]);
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535 && port !== 54322,
  "Pass the explicit port of a disposable local Supabase database.");
const db = postgres({ host: "127.0.0.1", port, user: "postgres", password: "postgres", database: "postgres", max: 3 });
const userId = randomUUID();
const ownerId = randomUUID();
const gameId = randomUUID();

async function asOwner(sql: TransactionSql) {
  await sql`set local role authenticated`;
  await sql`select set_config('request.jwt.claim.sub', ${userId}, true)`;
}

async function race<T>(hold: (sql: TransactionSql) => Promise<void>, contend: (sql: TransactionSql) => Promise<T>,
  beforeRelease?: () => Promise<unknown>) {
  const ready = Promise.withResolvers<number>();
  const waiting = Promise.withResolvers<number>();
  const release = Promise.withResolvers<void>();
  const holder = db.begin(async (sql) => {
    await hold(sql);
    const [{ pid }] = await sql`select pg_backend_pid() as pid`;
    ready.resolve(pid);
    await release.promise;
  });
  const holderReady = Promise.race([
    ready.promise,
    holder.then(() => { throw new Error("The holder finished before taking the lock."); }),
  ]);
  const waiter = db.begin(async (sql) => {
    await holderReady;
    await sql`set local statement_timeout = '15s'`;
    const [{ pid }] = await sql`select pg_backend_pid() as pid`;
    waiting.resolve(pid);
    return contend(sql);
  });
  const outcome = waiter.then((value) => ({ value }), (error: unknown) => ({ error }));
  try {
    const [holderPid, waiterPid] = await Promise.race([
      Promise.all([holderReady, waiting.promise]),
      outcome.then(() => { throw new Error("The competing request finished before lock observation began."); }),
    ]);
    const deadline = Date.now() + 5000;
    let blocked = false;
    do {
      const [row] = await db`select ${holderPid}::integer = any(pg_blocking_pids(${waiterPid})) as blocked`;
      blocked = row.blocked;
      if (!blocked) await delay(25);
    } while (!blocked && Date.now() < deadline);
    assert.ok(blocked, "The competing request should wait on the event row.");
    await beforeRelease?.();
  } finally {
    release.resolve();
    await holder;
  }
  return outcome;
}

async function createEvent(id: string, nearStart = false) {
  await db`insert into public.events
    (id, organizer_id, game_id, title, starts_at, time_zone, country_code, format,
     capacity, registration_url, description, created_at)
    values (${id}, ${ownerId}, ${gameId}, 'Concurrency fixture',
      clock_timestamp() + ${nearStart ? "3 seconds" : "7 days"}::interval, 'UTC', 'IT', 'online',
      32, 'https://example.com/signup', 'Fixture', now() - interval '2 hours')`;
}

async function cancel(sql: TransactionSql, eventId: string) {
  await asOwner(sql);
  const [{ status }] = await sql`select public.cancel_event(${eventId}) as status`;
  return status;
}

try {
  await db.begin(async (sql) => {
    await sql`insert into auth.users (id) values (${userId})`;
    await sql`insert into public.users (id, display_name) values (${userId}, 'Cancellation fixture')`;
    await sql`insert into public.organizers (id, user_id, display_name) values (${ownerId}, ${userId}, 'Cancellation fixture')`;
    await sql`insert into public.games (id, slug, name) values (${gameId}, ${gameId}, 'Cancellation fixture')`;
  });

  for (const kind of ["cancel", "edit", "report", "metric"] as const) {
    const id = randomUUID();
    await createEvent(id);
    let canonical: Date;
    const result = await race(async (sql) => {
      assert.equal(await cancel(sql, id), "cancelled");
      const [{ cancelled_at }] = await sql`select cancelled_at from public.events where id = ${id}`;
      canonical = cancelled_at;
    }, async (sql) => {
      if (kind === "cancel") return cancel(sql, id);
      if (kind === "metric") {
        await sql`set local role service_role`;
        const samples = [{ event_id: id, visitor_hash: "a".repeat(64), src: "direct" }];
        return (await sql`select * from public.record_event_metrics('view', ${sql.json(samples)})`).length;
      }
      await asOwner(sql);
      if (kind === "edit") return (await sql`update public.events set title = 'Changed' where id = ${id} returning id`).length;
      return sql`select public.save_registration_report(${id}, 0, null, null)`;
    });
    if (kind === "report") {
      assert.ok("error" in result);
      assert.match(String(result.error), /report_unavailable/);
    } else {
      assert.deepEqual(result, { value: kind === "cancel" ? "already_cancelled" : 0 });
    }
    const [stored] = await db`select title, cancelled_at,
      (select count(*)::int from public.registration_reports where event_id = ${id}) as reports,
      (select count(*)::int from public.event_views where event_id = ${id}) as views
      from public.events where id = ${id}`;
    assert.deepEqual(stored, { title: "Concurrency fixture", cancelled_at: canonical!, reports: 0, views: 0 });
    console.log(`Verified cancellation versus ${kind}.`);
  }

  const boundaryId = randomUUID();
  await createEvent(boundaryId, true);
  const result = await race(async (sql) => {
    await sql`select id from public.events where id = ${boundaryId} for no key update`;
  }, (sql) => cancel(sql, boundaryId), async () => {
    await db`select pg_sleep_until(starts_at) from public.events where id = ${boundaryId}`;
  });
  assert.deepEqual(result, { value: "already_started" });
  const [{ cancelled_at }] = await db`select cancelled_at from public.events where id = ${boundaryId}`;
  assert.equal(cancelled_at, null);
  console.log("Verified a cancellation waiting across the start instant.");
} finally {
  await db`delete from auth.users where id = ${userId}`;
  await db`delete from public.games where id = ${gameId}`;
  await db.end();
}
