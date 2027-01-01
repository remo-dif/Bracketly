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
const sourceId = randomUUID();
const eventId = randomUUID();

async function asOwner(sql: TransactionSql) {
  await sql`set local role authenticated`;
  await sql`set local statement_timeout = '15s'`;
  await sql`select set_config('request.jwt.claim.sub', ${userId}, true)`;
  const [{ pid }] = await sql`select pg_backend_pid() as pid`;
  return pid as number;
}

function publish(sql: TransactionSql, id: string, title: string) {
  return sql`insert into public.events
    (id, organizer_id, game_id, title, starts_at, time_zone, country_code, format,
     capacity, registration_url, description)
    values (${id}, ${ownerId}, ${gameId}, ${title}, now() + interval '7 days',
      'UTC', 'IT', 'online', 32, 'https://example.com/new-edition', 'Fixture')
    on conflict (id) do nothing returning id`;
}

try {
  await db.begin(async (sql) => {
    await sql`insert into auth.users (id) values (${userId})`;
    await sql`insert into public.users (id, display_name) values (${userId}, 'Duplication fixture')`;
    await sql`insert into public.organizers (id, user_id, display_name) values (${ownerId}, ${userId}, 'Duplication fixture')`;
    await sql`insert into public.games (id, slug, name) values (${gameId}, ${gameId}, 'Duplication fixture')`;
    await sql`insert into public.events
      (id, organizer_id, game_id, title, starts_at, time_zone, country_code, format,
       capacity, registration_url, description, created_at)
      values (${sourceId}, ${ownerId}, ${gameId}, 'Original', now() - interval '3 days', 'UTC', 'IT',
        'online', 32, 'https://example.com/original', 'Fixture', now() - interval '5 days')`;
  });
  const inserted = Promise.withResolvers<number>();
  const waiting = Promise.withResolvers<number>();
  const release = Promise.withResolvers<void>();
  const first = db.begin(async (sql) => {
    const pid = await asOwner(sql);
    assert.equal((await publish(sql, eventId, "First publication")).length, 1);
    inserted.resolve(pid);
    await release.promise;
  });
  const firstReady = Promise.race([
    inserted.promise,
    first.then(() => { throw new Error("Initial transaction finished before lock observation began."); }),
  ]);
  const retry = db.begin(async (sql) => {
    await firstReady;
    waiting.resolve(await asOwner(sql));
    return publish(sql, eventId, "Replayed input");
  });
  const retryResult = retry.then((rows) => ({ rows }), (error: unknown) => ({ error }));
  try {
    const [holder, waiter] = await Promise.race([
      Promise.all([firstReady, waiting.promise]),
      retryResult.then(() => { throw new Error("Retry finished before lock observation began."); }),
    ]);
    let blocked = false;
    const deadline = Date.now() + 5000;
    do {
      const [row] = await db`select ${holder}::integer = any(pg_blocking_pids(${waiter})) as blocked`;
      blocked = row.blocked;
      if (!blocked) await delay(25);
    } while (!blocked && Date.now() < deadline);
    assert.ok(blocked, "The same-intent retry waits for the publication lock.");
  } finally {
    release.resolve();
    await first;
  }
  const retried = await retryResult;
  assert.ok("rows" in retried);
  assert.equal(retried.rows.length, 0);
  const [stored] = await db`select title from public.events where id = ${eventId}`;
  assert.equal(stored.title, "First publication");
  console.log("Verified one committed row for simultaneous retries of the same intent.");

  const independentIds = [randomUUID(), randomUUID()];
  const independenceReady = Promise.withResolvers<void>();
  const pids = new Set<number>();
  await Promise.all(independentIds.map((id) => db.begin(async (sql) => {
    pids.add(await asOwner(sql));
    if (pids.size === 2) independenceReady.resolve();
    await Promise.race([independenceReady.promise, delay(5000, undefined, { ref: false }).then(() => {
      throw new Error("The independent publication transactions did not start concurrently.");
    })]);
    assert.equal((await publish(sql, id, "Same tournament")).length, 1);
  })));
  const rows = await db`select id from public.events where organizer_id = ${ownerId}`;
  assert.deepEqual(new Set(rows.map(({ id }) => id)), new Set([sourceId, eventId, ...independentIds]));
  const [source] = await db`select title, registration_url, cancelled_at from public.events where id = ${sourceId}`;
  assert.deepEqual(source, { title: "Original", registration_url: "https://example.com/original", cancelled_at: null });
  console.log("Verified independent event IDs from concurrent publications, with the original unchanged.");
} finally {
  await db`delete from auth.users where id = ${userId}`;
  await db`delete from public.games where id = ${gameId}`;
  await db.end();
}
