import { test } from "node:test";
import assert from "node:assert/strict";
import { purchaseCost, replayHolding } from "@financial-life/domain/finance";
import { history, transaction as tx } from "./fixtures/history.ts";
test("weighted average includes purchase fees and ignores disposal proceeds", () => {
  assert.equal(purchaseCost(history[0], "per-unit"), "57");
  assert.deepEqual(replayHolding(history, "per-unit", "2024-02-01"), {
    quantity: "20",
    remainingCost: "130",
    averageCost: "6.5",
  });
  assert.deepEqual(replayHolding(history, "per-unit", "2024-03-01"), {
    quantity: "15",
    remainingCost: "97.5",
    averageCost: "6.5",
  });
  assert.equal(
    replayHolding(
      [...history, tx({ id: "future", date: "2025-01-01", quantity: "100" })],
      "per-unit",
      "2024-03-01",
    ).remainingCost,
    "97.5",
  );
});
test("percentage, settlement overrides and fractional quantities preserve cost", () => {
  assert.equal(
    purchaseCost(
      tx({ quantity: "10000", quote: "98.5", fee: "10" }),
      "percentage",
    ),
    "9860",
  );
  assert.equal(
    purchaseCost(
      tx({ quantity: "10000", quote: "98.5", fee: "10", actualTotal: "9900" }),
      "percentage",
    ),
    "9900",
  );
  assert.equal(
    purchaseCost(
      tx({ quantity: "0.125", quote: "8", fee: "0.01" }),
      "per-unit",
    ),
    "1.01",
  );
  assert.equal(
    replayHolding(
      [
        ...history.slice(0, 2),
        tx({
          id: "sale",
          date: "2024-03-01",
          action: "sell",
          quantity: "5",
          actualTotal: "999",
          fee: "40",
        }),
      ],
      "per-unit",
      "2024-04-01",
    ).remainingCost,
    "97.5",
  );
});
test("redemption resets cost and a later purchase starts fresh", () => {
  const closed = [
    ...history,
    tx({
      id: "close",
      date: "2024-04-01",
      action: "redemption",
      quantity: "15",
    }),
  ];
  assert.deepEqual(replayHolding(closed, "per-unit", "2024-04-01"), {
    quantity: "0",
    remainingCost: "0",
    averageCost: null,
  });
  assert.equal(
    replayHolding(
      [
        ...closed,
        tx({
          id: "new",
          date: "2024-05-01",
          quantity: "2",
          quote: "3",
          fee: "1",
        }),
      ],
      "per-unit",
      "2024-05-01",
    ).averageCost,
    "3.5",
  );
});
test("same-day explicit order changes remaining purchase cost", () => {
  const events = [
    tx({ fee: "0" }),
    tx({ id: "s", withinDayOrder: 2, action: "sell", quantity: "5", fee: "0" }),
    tx({ id: "b", withinDayOrder: 3, quote: "7", fee: "0" }),
  ];
  assert.equal(
    replayHolding(events, "per-unit", "2024-01-01").remainingCost,
    "95",
  );
  events[1].withinDayOrder = 3;
  events[2].withinDayOrder = 2;
  assert.equal(
    replayHolding(events, "per-unit", "2024-01-01").remainingCost,
    "90",
  );
  assert.throws(
    () =>
      replayHolding(
        [tx({ action: "sell", id: "oversold" })],
        "per-unit",
        "2024-01-01",
      ),
    (e: any) => e.errors[0].conflictingTransactionId === "oversold",
  );
});
test("fractional allocations retain forty-digit precision and close exactly", () => {
  const events = [
    tx({ quantity: "3", quote: "0", fee: "0", actualTotal: "1" }),
    tx({ id: "s", date: "2024-02-01", action: "sell", quantity: "1" }),
  ];
  assert.equal(
    replayHolding(events, "per-unit", "2024-02-01").remainingCost,
    "0.6666666666666666666666666666666666666667",
  );
  assert.equal(
    replayHolding(
      [
        ...events,
        tx({ id: "s2", date: "2024-03-01", action: "sell", quantity: "2" }),
      ],
      "per-unit",
      "2024-03-01",
    ).remainingCost,
    "0",
  );
});
test("independent calls for separate accounts have independent purchase costs", () => {
  assert.equal(
    replayHolding(history, "per-unit", "2024-03-01").averageCost,
    "6.5",
  );
  assert.equal(
    replayHolding(
      [tx({ accountId: "other", quote: "20", fee: "0" })],
      "per-unit",
      "2024-03-01",
    ).averageCost,
    "20",
  );
  assert.equal(
    replayHolding(history, "per-unit", "2024-03-01").remainingCost,
    "97.5",
  );
});
