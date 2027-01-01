import assert from "node:assert/strict";
import test from "node:test";
import { scheduleLock } from "../src/events/lifecycle.mts";
import { saveOrganizerEvent, type EventWriter } from "../src/events/save-event.mts";

const now = Date.parse("2035-02-02T18:00:00Z");
const id = "00000000-0000-4000-8000-000000000701";
const values = {
  title: "Test tournament", description: "Test", game_id: id, localStart: "2035-02-03T18:00",
  time_zone: "UTC", country_code: "IT", format: "online", capacity: "32",
  registration_url: "https://example.com/signup",
};

test("scheduling locks at the start instant or when any report exists", () => {
  assert.equal(scheduleLock("2035-02-02T18:00:00.001Z", false, now), undefined);
  assert.equal(scheduleLock("2035-02-02T18:00:00Z", false, now), "scheduleStarted");
  assert.equal(scheduleLock("2035-02-02T17:59:59.999Z", false, now), "scheduleStarted");
  assert.equal(scheduleLock("2035-02-03T18:00:00Z", true, now), "scheduleReported");
});

test("a reschedule must be strictly future and keep daylight-saving validation", async () => {
  const unexpectedWrite: EventWriter = async () => assert.fail("Invalid schedules must not reach persistence");
  for (const localStart of ["2035-02-02T18:00", "2035-02-01T18:00"]) {
    assert.deepEqual(await saveOrganizerEvent("edit", id, { ...values, localStart }, unexpectedWrite, values, now),
      { status: "pastStart" });
  }
  for (const localStart of ["2035-03-25T02:30", "2035-10-28T02:30"]) {
    const result = await saveOrganizerEvent("edit", id, { ...values, localStart, time_zone: "Europe/Rome" }, unexpectedWrite, values, now);
    assert.equal(result.status, "invalid");
  }
  const write: EventWriter = async (_mode, eventId, event) => {
    assert.equal(eventId, id);
    assert.equal(event.starts_at, "2035-02-04T18:00:00Z");
    return { status: "saved", secondPublication: false };
  };
  assert.equal((await saveOrganizerEvent("edit", id, { ...values, localStart: "2035-02-04T18:00" }, write, values, now)).status, "saved");
});

test("descriptive edits omit the schedule, even for an ambiguous historical wall time", async () => {
  const original = { localStart: "2025-10-26T02:30", time_zone: "Europe/Rome" };
  const write: EventWriter = async (_mode, _id, event) => {
    assert.equal("starts_at" in event, false);
    assert.equal("time_zone" in event, false);
    assert.equal(event.title, "Updated title");
    return { status: "saved", secondPublication: false };
  };
  assert.equal((await saveOrganizerEvent("edit", id, { ...values, ...original, title: "Updated title" }, write, original, now)).status, "saved");
});
