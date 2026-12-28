import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { openLocalDemoDatabase, seedDemoEvents } from "./demo-seed-data.mts";

const db = openLocalDemoDatabase();
const rollback = new Error("Roll back demo seed verification fixtures");

try {
  await db.begin(async (tx) => {
    const userId = randomUUID();
    const organizerId = randomUUID();
    await tx`insert into auth.users (id) values (${userId})`;
    await tx`insert into public.users (id, display_name) values (${userId}, 'Demo seed check')`;
    await tx`insert into public.organizers (id, user_id, display_name)
      values (${organizerId}, ${userId}, 'Demo seed check')`;

    const ids = await seedDemoEvents(tx, organizerId);
    assert.deepEqual(await seedDemoEvents(tx, organizerId), ids);

    await tx`select set_config('request.jwt.claim.sub', ${userId}, true)`;
    await tx`set local role authenticated`;
    const rows = await tx`
      select id, report_open, declared_count, views::integer, clicks::integer
      from public.organizer_dashboard()
    `;
    assert.equal(rows.length, 3);
    const byId = new Map(rows.map((row) => [row.id, row]));
    assert.equal(byId.get(ids.upcoming)?.report_open, false);
    assert.equal(byId.get(ids.upcoming)?.declared_count, null);
    assert.equal(byId.get(ids.unreported)?.report_open, true);
    assert.equal(byId.get(ids.unreported)?.declared_count, null);
    assert.equal(byId.get(ids.unreported)?.views, 2);
    assert.equal(byId.get(ids.unreported)?.clicks, 1);
    assert.equal(byId.get(ids.zeroReport)?.report_open, true);
    assert.equal(byId.get(ids.zeroReport)?.declared_count, 0);

    await tx`reset role`;
    await tx`set local role anon`;
    const visible = await tx`select id from public.events where organizer_id = ${organizerId}`;
    assert.deepEqual(visible.map(({ id }) => id), [ids.upcoming]);
    throw rollback;
  });
} catch (error) {
  if (error !== rollback) throw error;
  console.log("Demo seed verified twice on local Supabase. All test fixtures rolled back.");
} finally {
  await db.end();
}
