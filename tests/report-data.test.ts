import { test } from "node:test";
import assert from "node:assert/strict";
import type { Holding, HoldingsReport } from "@financial-life/domain/contracts";
import { allocationGroups, instrumentProfitLoss, reportRange } from "../apps/web/src/report-data.ts";

const holding = (values: Partial<Holding> = {}): Holding => ({
  accountId: "a", accountName: "Broker A", instrumentId: "i", instrumentName: "Shared ETF",
  assetType: "etf", exposure: "equity", quotation: "per-unit", quantity: "1",
  remainingCost: "8", averageCost: "8", value: "10", unrealizedProfitLoss: "2",
  priceDate: "2026-01-01", quote: "10", ...values,
});
const report = (values: Partial<HoldingsReport> = {}): HoldingsReport => ({
  date: "2026-11-27", complete: true, total: "10", knownSubtotal: "10",
  investmentValue: "10", cashValue: "0", holdings: [holding()], cash: [],
  purchaseCost: "8", unrealizedProfitLoss: "2", sources: [], missing: [], ...values,
});

test("allocation combines shared instruments and keeps cash separate from exposure", () => {
  const data = report({
    total: "40", holdings: [holding(), holding({ accountId: "b", value: "20", remainingCost: "18" })],
    cash: [{ accountId: "a", accountName: "Broker A", value: "10", sourceDate: "2026-01-01" }],
  });
  const instruments = allocationGroups(data, "instrument");
  assert.deepEqual(instruments.find(g => g.id === "i"), {
    id: "i", label: "Shared ETF", value: "30", knownSubtotal: "30", percentage: "75",
  });
  assert.equal(allocationGroups(data, "exposure").find(g => g.label === "Equity")?.value, "30");
  assert.equal(allocationGroups(data, "exposure").find(g => g.label === "Cash")?.percentage, "25");
  assert.equal(allocationGroups(data, "account").find(g => g.id === "a")?.value, "20");
});

test("negative cash disables percentages even when hidden in a positive account total", () => {
  const data = report({ total: "9", cash: [{ accountId: "a", accountName: "Broker A", value: "-1", sourceDate: "2026-01-01" }] });
  assert.equal(allocationGroups(data, "account")[0].value, "9");
  assert.equal(allocationGroups(data, "account")[0].percentage, null);
  assert.equal(allocationGroups(data, "exposure").find(g => g.label === "Cash")?.value, "-1");
  assert.equal(allocationGroups(report({ total: "0", holdings: [] }), "exposure").length, 0);
  assert.equal(allocationGroups(report({ total: "0", holdings: [holding({ value: "0" })] }), "instrument")[0].percentage, null);
});

test("incomplete groups retain exact known subtotals without invented percentages", () => {
  const data = report({
    complete: false, total: null,
    holdings: [holding(), holding({ accountId: "b", value: null, unrealizedProfitLoss: null })],
  });
  const group = allocationGroups(data, "instrument")[0];
  assert.equal(group.value, null);
  assert.equal(group.knownSubtotal, "10");
  assert.equal(group.percentage, null);
  const pnl = instrumentProfitLoss(data)[0];
  assert.equal(pnl.remainingCost, "16");
  assert.equal(pnl.unrealizedProfitLoss, null);
  assert.equal(pnl.knownProfitLoss, "2");
});

test("profit/loss adds account costs exactly, excludes closed holdings and ignores missing cash", () => {
  const data = report({
    complete: false, total: null,
    holdings: [
      holding({ remainingCost: "0.1", unrealizedProfitLoss: "0.2" }),
      holding({ accountId: "b", remainingCost: "0.2", unrealizedProfitLoss: "0.1" }),
      holding({ instrumentId: "closed", quantity: "0", remainingCost: "0", value: "0", unrealizedProfitLoss: "0" }),
    ],
    cash: [{ accountId: "a", accountName: "Broker A", value: null, sourceDate: null }],
  });
  assert.equal(instrumentProfitLoss(data).length, 1);
  assert.equal(instrumentProfitLoss(data)[0].remainingCost, "0.3");
  assert.equal(instrumentProfitLoss(data)[0].unrealizedProfitLoss, "0.3");
  assert.equal(allocationGroups(data, "instrument").some(g => g.id === "closed"), false);
  const precise = report({ total: "100000000000000000000.3", holdings: [
    holding({ value: "100000000000000000000.1" }), holding({ accountId: "b", value: "0.2" }),
  ] });
  assert.equal(allocationGroups(precise, "instrument")[0].value, "100000000000000000000.3");
});

test("exposure groups retain Mixed and Unspecified instead of inferring look-through weights", () => {
  const groups = allocationGroups(report({ total: "20", holdings: [holding({ exposure: "mixed" }), holding({ instrumentId: "j", exposure: "unspecified" })] }), "exposure");
  assert.deepEqual(groups.map(g => g.label).sort(), ["Mixed", "Unspecified"]);
});

test("date shortcuts use local calendar dates and clamp the previous leap day", () => {
  assert.deepEqual(reportRange("6months", new Date(2026, 7, 31, 12)), { from: "2026-02-28", to: "2026-08-31" });
  const today = new Date(2024, 1, 29, 12);
  assert.deepEqual(reportRange("12months", today), { from: "2023-02-28", to: "2024-02-29" });
  assert.deepEqual(reportRange("month", today), { from: "2024-02-01", to: "2024-02-29" });
  assert.deepEqual(reportRange("year", today), { from: "2024-01-01", to: "2024-02-29" });
});
