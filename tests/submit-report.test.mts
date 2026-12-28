import assert from "node:assert/strict";
import test from "node:test";
import { submitRegistrationReport } from "../src/events/submit-report.mts";

const eventId = "00000000-0000-4000-8000-000000000421";

test("validates the submission before calling persistence", async () => {
  const unexpectedWrite = async () => { throw new Error("Unexpected persistence call"); };
  assert.deepEqual(await submitRegistrationReport(eventId, { count: "-1", note: "" }, unexpectedWrite), {
    status: "invalid", invalidCount: true, invalidNote: false,
  });
  assert.deepEqual(await submitRegistrationReport("invalid", { count: "0", note: "" }, unexpectedWrite), {
    status: "failed",
  });
});

test("preserves explicit zero and distinguishes first submission from correction", async () => {
  const input = { count: "0", note: " " };
  assert.deepEqual(await submitRegistrationReport(eventId, input, async (...args) => {
    assert.deepEqual(args, [eventId, 0, null]);
    return "created";
  }), { status: "saved", created: true, count: 0 });
  assert.deepEqual(await submitRegistrationReport(eventId, input, async () => "updated"), {
    status: "saved", created: false, count: 0,
  });
  assert.deepEqual(await submitRegistrationReport(eventId, input, async () => "failed"), {
    status: "failed",
  });
});
