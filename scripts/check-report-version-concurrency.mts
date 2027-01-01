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
const eventId = randomUUID();

async function asOwner(sql: TransactionSql) {
  await sql`set local role authenticated`;
  await sql`set local statement_timeout = '15s'`;
  await sql`select set_config('request.jwt.claim.sub', ${userId}, true)`;
  const [{ pid }] = await sql`select pg_backend_pid() as pid`;
  return pid as number;
}

async function save(sql: TransactionSql, count: number, version: number | null) {
  const [row] = await sql`select public.save_registration_report(${eventId}, ${count}, null, ${version}) as result`;
  return row.result;
}

async function compete(version: number | null, firstCount: number, secondCount: number) {
  const inserted = Promise.withResolvers<number>();
  const waiting = Promise.withResolvers<number>();
  const release = Promise.withResolvers<void>();
  const first = db.begin(async (sql) => {
    const pid = await asOwner(sql);
    const result = await save(sql, firstCount, version);
    inserted.resolve(pid);
    await release.promise;
    return result;
  });
  const locked = Promise.race([
    inserted.promise,
    first.then(() => { throw new Error("Initial transaction finished before lock observation began."); }),
  ]);
  const other = db.begin(async (sql) => {
    await locked;
    waiting.resolve(await asOwner(sql));
    return save(sql, secondCount, version);
  });
  const otherResult = other.then((result) => ({ result }), (error: unknown) => ({ error }));
  try {
    const [holder, waiter] = await Promise.race([
      Promise.all([locked, waiting.promise]),
      otherResult.then(() => { throw new Error("Concurrent report finished before lock observation began."); }),
    ]);
    let blocked = false;
    const deadline = Date.now() + 5000;
    do {
      const [row] = await db`select ${holder}::integer = any(pg_blocking_pids(${waiter})) as blocked`;
      blocked = row.blocked;
      if (!blocked) await delay(25);
    } while (!blocked && Date.now() < deadline);
    assert.ok(blocked, "The concurrent report must wait on the event lifecycle lock.");
  } finally {
    release.resolve();
    await first;
  }
  const second = await otherResult;
  if ("error" in second) throw second.error;
  return [await first, second.result];
}

try {
  await db.begin(async (sql) => {
    await sql`insert into auth.users (id) values (${userId})`;
    await sql`insert into public.users (id, display_name) values (${userId}, 'Report concurrency fixture')`;
    await sql`insert into public.organizers (id, user_id, display_name) values (${ownerId}, ${userId}, 'Report concurrency fixture')`;
    await sql`insert into public.games (id, slug, name) values (${gameId}, ${gameId}, 'Report concurrency fixture')`;
    await sql`insert into public.events
      (id, organizer_id, game_id, title, starts_at, time_zone, country_code, format,
       capacity, registration_url, description)
      values (${eventId}, ${ownerId}, ${gameId}, 'Report concurrency fixture', now() - interval '3 days', 'UTC',
        'IT', 'online', 32, 'https://example.com/signup', 'Fixture')`;
  });
  for (const [expected, first, second, outcomes] of [
    [null, 5, 8, ["created", "conflict"]],
    [1, 12, 10, ["updated", "conflict"]],
    [2, 9, 9, ["updated", "unchanged"]],
  ] as const) {
    const results = await compete(expected, first, second);
    assert.deepEqual(results.map(({ status }) => status), [...outcomes]);
    assert.deepEqual(results.map(({ count, version }) => ({ count, version })),
      [0, 1].map(() => ({ count: first, version: (expected ?? 0) + 1 })));
    console.log(`Verified ${outcomes.join(" / ")} at version ${expected ?? "missing"}.`);
  }
  const replay = await db.begin(async (sql) => { await asOwner(sql); return save(sql, 9, 2); });
  assert.equal(replay.status, "unchanged");
  assert.equal(replay.version, 3);
  const reviewed = await db.begin(async (sql) => { await asOwner(sql); return save(sql, 0, 3); });
  assert.equal(reviewed.status, "updated");
  const rows = await db`select declared_count, version::int from public.registration_reports where event_id = ${eventId}`;
  assert.deepEqual([...rows], [{ declared_count: 0, version: 4 }]);
  console.log("Verified a committed retry and a reviewed correction to zero on the same row.");
} finally {
  await db`delete from auth.users where id = ${userId}`;
  await db`delete from public.games where id = ${gameId}`;
  await db.end();
}
