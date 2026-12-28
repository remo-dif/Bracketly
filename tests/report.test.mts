import assert from "node:assert/strict";
import test from "node:test";
import { dashboardPage, reportSchema } from "../src/events/report.mts";

test("zero is a valid declared count and an empty note is null", () => {
  assert.deepEqual(reportSchema.parse({ count: "0", note: " " }), { count: 0, note: null });
});

test("report validation rejects malformed or oversized submissions", () => {
  for (const count of ["", "-1", "1.5", "1e2", "2147483648"]) {
    assert.equal(reportSchema.safeParse({ count, note: "" }).success, false);
  }
  assert.equal(reportSchema.safeParse({ count: "1", note: "x".repeat(501) }).success, false);
  assert.equal(reportSchema.parse({ count: "1", note: " <b>example</b> " }).note, "bexample/b");
});

test("dashboard paging ignores invalid and unbounded offsets", () => {
  assert.equal(dashboardPage("2"), 2);
  assert.equal(dashboardPage(["2", "3"]), 1);
  assert.equal(dashboardPage("50002"), 1);
});
