import assert from "node:assert/strict";
import test from "node:test";
import { cancelOrganizerEvent, cancellationOutcome } from "../src/events/cancel-event.mts";

test("invalid event IDs do not reach the cancellation RPC", async () => {
  const result = await cancelOrganizerEvent("invalid", async () => assert.fail("Unexpected persistence call"));
  assert.equal(result, "unavailable");
});

test("cancellation preserves authoritative outcomes including retries and failures", async () => {
  const eventId = "00000000-0000-4000-8000-000000000821";
  for (const outcome of cancellationOutcome.options) {
    assert.equal(await cancelOrganizerEvent(eventId, async (id) => {
      assert.equal(id, eventId);
      return outcome;
    }), outcome);
  }
});
