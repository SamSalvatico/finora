import { test } from "node:test";
import assert from "node:assert/strict";
import { fullySoldInstruments, isStale, latestDates, staleAfterDays } from "@financial-life/domain/freshness";
import type { Action } from "@financial-life/domain/contracts";

test("fully sold instruments have no remaining quantity as of today, with exact decimal quantities", () => {
  const row = (instrumentId: string, action: Action, quantity: string, date = "2026-11-01", accountId = "a") => ({ instrumentId, action, quantity, date, accountId });
  const sold = fullySoldInstruments([
    row("sold", "buy", "0.3"), row("sold", "sell", "0.1"), row("sold", "sell", "0.2"),
    row("redeemed", "buy", "1000"), row("redeemed", "redemption", "1000"),
    row("partial", "buy", "1"), row("partial", "sell", "0.999999999999999999999999999999"),
    row("repurchased", "buy", "1"), row("repurchased", "sell", "1"), row("repurchased", "buy", "0.5"),
    row("future-sale", "buy", "1"), row("future-sale", "sell", "1", "2026-11-28"),
    row("future-buy", "buy", "1"), row("future-buy", "sell", "1"), row("future-buy", "buy", "1", "2026-11-28"),
    row("only-future", "buy", "1", "2026-11-28"),
    row("today", "buy", "1"), row("today", "sell", "1", "2026-11-27"),
    row("other-account", "buy", "1000000000000000000000000000000"),
    row("other-account", "buy", "0.00000000000000000001", "2026-11-01", "b"),
    row("other-account", "sell", "1000000000000000000000000000000"),
  ], "2026-11-27");
  assert.deepEqual([...sold].sort(), ["future-buy", "redeemed", "sold", "today"]);
  assert.deepEqual([...fullySoldInstruments([], "2026-11-27")], []);
});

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
