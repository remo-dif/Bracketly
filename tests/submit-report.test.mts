import assert from "node:assert/strict";
import test from "node:test";
import { submitRegistrationReport } from "../src/events/submit-report.mts";
import { exceedsReportCapacity, parseReportCount } from "../src/events/report-count.mts";

const eventId = "00000000-0000-4000-8000-000000000421";

test("validates the submission before calling persistence", async () => {
  const unexpectedWrite = async () => { throw new Error("Unexpected persistence call"); };
  assert.deepEqual(await submitRegistrationReport(eventId, { count: "-1", note: "" }, null, unexpectedWrite), {
    status: "invalid", invalidCount: true, invalidNote: false,
  });
  assert.deepEqual(await submitRegistrationReport("invalid", { count: "0", note: "" }, null, unexpectedWrite), {
    status: "failed",
  });
});

test("preserves explicit zero and distinguishes first submission from correction", async () => {
  const input = { count: "0", note: " " };
  const report = { count: 0, note: null, version: 1 };
  assert.deepEqual(await submitRegistrationReport(eventId, input, null, async (...args) => {
    assert.deepEqual(args, [eventId, 0, null, null]);
    return { status: "created", report, capacity: 32 };
  }), { status: "created", report, capacity: 32 });
  assert.deepEqual(await submitRegistrationReport(eventId, input, 1, async (...args) => {
    assert.deepEqual(args, [eventId, 0, null, 1]);
    return { status: "conflict", report: { count: 5, note: "Other tab", version: 2 }, capacity: 32 };
  }), { status: "conflict", report: { count: 5, note: "Other tab", version: 2 }, capacity: 32 });
  assert.deepEqual(await submitRegistrationReport(eventId, input, 1, async () => ({ status: "failed" })), {
    status: "failed",
  });
});

test("the advisory warning uses the integer contract without clamping", () => {
  for (const invalid of ["", " ", "-1", "1.5", "1e2", "NaN", "Infinity", "2147483648"]) {
    assert.equal(parseReportCount(invalid), null);
    assert.equal(exceedsReportCapacity(invalid, 32), false);
  }
  assert.equal(parseReportCount("0"), 0);
  assert.equal(parseReportCount("2147483647"), 2147483647);
  assert.equal(exceedsReportCapacity("50", null), false);
  assert.equal(exceedsReportCapacity("32", 32), false);
  assert.equal(exceedsReportCapacity("33", 32), true);
});
