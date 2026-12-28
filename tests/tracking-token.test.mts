import assert from "node:assert/strict";
import test from "node:test";
import { issueTrackingToken, normalizeSource, trackingHash } from "../src/events/tracking-token.mts";

const event = "00000000-0000-4000-8000-000000000204";
const secret = "local-test-only-secret-for-event-tracking";
const issued = Date.parse("2035-02-02T23:59:00Z");

test("the same event render deduplicates across a UTC day boundary", () => {
  const token = issueTrackingToken(event, secret, issued);
  assert.ok(token);
  const hash = trackingHash(event, token, secret, issued);
  assert.match(hash ?? "", /^[0-9a-f]{64}$/);
  assert.equal(trackingHash(event, token, secret, issued + 120_000), hash);
  const other = issueTrackingToken(event, secret, issued);
  assert.ok(other);
  assert.notEqual(trackingHash(event, other, secret, issued), hash);
});

test("forged, expired or cross-event tokens are rejected", () => {
  const token = issueTrackingToken(event, secret, issued);
  assert.ok(token);
  const forged = `${token[0] === "X" ? "Y" : "X"}${token.slice(1)}`;
  assert.equal(trackingHash(event, forged, secret, issued), null);
  assert.equal(trackingHash(event, token, "different-test-secret-that-is-long-enough", issued), null);
  assert.equal(trackingHash("00000000-0000-4000-8000-000000000205", token, secret, issued), null);
  assert.equal(trackingHash(event, token, secret, issued + 1_800_000), null);
  assert.equal(trackingHash(event, "broken", secret, issued), null);
});

test("only allowlisted source labels are stored", () => {
  assert.equal(normalizeSource("catalog"), "catalog");
  assert.equal(normalizeSource("https://example.com?email=someone"), "direct");
});
