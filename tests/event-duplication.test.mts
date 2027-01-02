import assert from "node:assert/strict";
import test from "node:test";
import { duplicateEventValues, publishDuplicateEvent } from "../src/events/duplicate-event.mts";

const sourceId = "00000000-0000-4000-8000-000000000841";
const intentId = "00000000-0000-4000-8000-000000000842";
const gameId = "00000000-0000-4000-8000-000000000843";
const source = {
  id: sourceId, title: "Weekly tournament", description: "Fixture", game_id: gameId,
  country_code: "IT", format: "online", time_zone: "Europe/Rome", capacity: 32,
  starts_at: "2030-01-01T18:00:00Z", registration_url: "https://example.com/old",
  cancelled_at: "2029-01-01T18:00:00Z", declared_count: 0, views: 10, clicks: 4,
};

test("duplicate preparation copies only allowed fields and clears occurrence-specific inputs", () => {
  assert.deepEqual(duplicateEventValues(source, [gameId]), {
    title: source.title, description: source.description, game_id: gameId, country_code: "IT",
    format: "online", time_zone: "Europe/Rome", capacity: "32", localStart: "", registration_url: "",
  });
  assert.equal(duplicateEventValues(source, []).game_id, "");
  const legacy = duplicateEventValues({ ...source, format: "unknown", time_zone: "invalid", capacity: -1 }, [gameId]);
  assert.equal(legacy.format, "");
  assert.equal(legacy.time_zone, "");
  assert.equal(legacy.capacity, "");
});

test("invalid or unauthorized sources cannot reach publication", async () => {
  const unexpected = async () => assert.fail("Unexpected persistence");
  assert.equal((await publishDuplicateEvent("invalid", intentId, unexpected, unexpected)).status, "sourceUnavailable");
  assert.equal((await publishDuplicateEvent(sourceId, sourceId, unexpected, unexpected)).status, "sourceUnavailable");
  assert.equal((await publishDuplicateEvent(sourceId, intentId, async () => "sourceUnavailable", unexpected)).status, "sourceUnavailable");
});

test("a completed intent succeeds without revalidating changed draft fields or rewriting the event", async () => {
  const result = await publishDuplicateEvent(sourceId, intentId, async (source, intent) => {
    assert.equal(source, sourceId);
    assert.equal(intent, intentId);
    return "published";
  }, async () => assert.fail("The completed intent must not publish again"));
  assert.deepEqual(result, { status: "saved", secondPublication: false });
});

test("an ambiguous or rate-limited write checks for a concurrent committed publication", async () => {
  for (const status of ["failed", "rateLimited", "gameUnavailable"] as const) {
    let reads = 0;
    const result = await publishDuplicateEvent(sourceId, intentId, async () => ++reads === 1 ? "ready" : "published",
      async () => ({ status }));
    assert.deepEqual(result, { status: "saved", secondPublication: false });
    assert.equal(reads, 2);
  }
  const result = await publishDuplicateEvent(sourceId, intentId, async () => "ready", async () => ({ status: "failed" }));
  assert.deepEqual(result, { status: "failed" });
});
