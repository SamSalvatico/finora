import { test } from "node:test";
import assert from "node:assert/strict";
import { isStale, latestDates, staleAfterDays } from "../shared/freshness.ts";

test("staleness uses calendar dates with a strict cutoff across daylight saving changes", () => {
  const today = new Date(2026, 2, 30, 0, 15);
  assert.equal(isStale("2026-03-22", 7, today), true);
  assert.equal(isStale("2026-03-23", 7, today), false);
  assert.equal(isStale("2026-03-30", 0, today), false);
  assert.equal(isStale("2026-03-29", 0, today), true);
  assert.equal(isStale("2026-03-31", 7, today), false);
});

test("latest dates are selected independently regardless of observation order", () => {
  assert.deepEqual(latestDates([
    { id: "a", date: "2026-11-20" },
    { id: "b", date: "2026-11-21" },
    { id: "a", date: "2026-11-01" },
  ], row => row.id), { a: "2026-11-20", b: "2026-11-21" });
});

test("the environment threshold accepts whole nonnegative days and defaults invalid values", () => {
  assert.equal(staleAfterDays("3"), 3);
  assert.equal(staleAfterDays("0"), 0);
  for (const value of [undefined, "", " ", "-1", "1.5", "bad", "Infinity", "9007199254740992"]) {
    assert.equal(staleAfterDays(value), 7);
  }
});
