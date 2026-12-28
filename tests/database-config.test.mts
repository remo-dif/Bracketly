import assert from "node:assert/strict";
import test from "node:test";
import { readDatabaseUrl } from "../src/db/config.mts";

test("accepts a PostgreSQL connection URL", () => {
  const url = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
  assert.equal(readDatabaseUrl(url), url);
});

test("rejects missing and non-PostgreSQL connection URLs", () => {
  for (const value of [undefined, "", "https://example.com"]) {
    assert.throws(() => readDatabaseUrl(value), /DATABASE_URL/);
  }
});
