import assert from "node:assert/strict";
import test from "node:test";
import { eventSchema, formatLocalStart } from "../src/events/validation.mts";

const event = {
  title: " Torneo ", game_id: "00000000-0000-4000-8000-000000000021",
  localStart: "2027-07-12T19:30", time_zone: "Europe/Rome", country_code: "IT",
  format: "online", capacity: "32", registration_url: "https://example.com/signup",
  description: "Serata di torneo",
};

test("resolves and round-trips the chosen wall time", () => {
  const parsed = eventSchema.parse(event);
  assert.equal(parsed.starts_at, "2027-07-12T17:30:00Z");
  assert.equal(formatLocalStart(parsed.starts_at, parsed.time_zone), event.localStart);
  assert.equal(parsed.title, "Torneo");
  assert.equal(parsed.capacity, 32);
});

test("rejects invalid dates and times in daylight-saving gaps or overlaps", () => {
  for (const localStart of ["2027-02-30T12:00", "2027-03-28T02:30", "2027-10-31T02:30"]) {
    assert.equal(eventSchema.safeParse({ ...event, localStart }).success, false);
  }
});

test("rejects unsafe URLs, unsupported countries and invalid capacities", () => {
  for (const invalid of [
    { registration_url: "http://example.com" },
    { registration_url: "javascript:alert(1)" },
    { registration_url: "https://user:pass@example.com" },
    { country_code: "ZZ" },
    { time_zone: "+02:00" },
    { capacity: "0" },
    { capacity: "3.5" },
    { capacity: "2147483648" },
  ]) {
    assert.equal(eventSchema.safeParse({ ...event, ...invalid }).success, false);
  }
});
