import assert from "node:assert/strict";
import test from "node:test";
import { catalogPageUrl, parseCatalogFilters } from "../src/catalog/filters.mts";

test("keeps all four valid filters when generating pagination links", () => {
  const filters = parseCatalogFilters({ game: "tekken-8", country: "IT", format: "online", date: "2028-02-29", page: "3" });
  assert.deepEqual(filters, { game: "tekken-8", country: "IT", format: "online", date: "2028-02-29", page: 3 });
  assert.equal(catalogPageUrl(filters, 2), "/?game=tekken-8&country=IT&format=online&date=2028-02-29&page=2");
});

test("ignores duplicate, malformed and empty query values", () => {
  const filters = parseCatalogFilters({ game: ["a", "b"], country: "ZZ", format: "", date: "2027-02-29", page: "-1" });
  assert.deepEqual(filters, { game: undefined, country: undefined, format: undefined, date: undefined, page: 1 });
  assert.equal(catalogPageUrl(filters, 1), "/");
});
