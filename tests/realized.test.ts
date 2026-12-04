import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { openDatabase } from "@financial-life/data/node/db";
import { createAuthenticatedApi } from "./helpers/authenticated-api.ts";
import { saveBatch, listRecords, mutateRecord, reorder } from "@financial-life/data/node/records";
import type { TransactionInput } from "@financial-life/domain/contracts";

async function setup(t: TestContext) {
  const db = openDatabase(":memory:"), {app, inject} = await createAuthenticatedApi({ db });
  t.after(async () => { await app.close(); db.close(); });
  db.exec(`INSERT INTO accounts(id,name,institution,kind) VALUES('a','Broker A','Bank','broker'),('b','Broker B','Bank','broker');
    INSERT INTO instruments(id,name,asset_type,quotation) VALUES('i','ETF','etf','per-unit'),('bond','Bond','bond','percentage');`);
  const trade = (values: Partial<TransactionInput> = {}) => saveBatch(db, { kind: "transactions", rows: [{ accountId: "a", instrumentId: "i", date: "2024-01-01", action: "buy", quantity: "100", quote: "10", fee: "0", actualTotal: null, ...values }] }, false).records[0];
  const report = async (query = "from=2026-01-01&to=2026-12-31") => {
    const response = await inject("/api/reports/realized?" + query);
    assert.equal(response.statusCode, 200, response.body);
    return response.json();
  };
  return { db, app, trade, report , inject};
}

test("instrument details use earlier cost, settlement proceeds, and the selected account", async t => {
  const { db, trade, inject } = await setup(t);
  trade({ instrumentId: "bond", quantity: "5000", quote: "100" });
  trade({ instrumentId: "bond", date: "2026-06-01", action: "sell", quantity: "5000", quote: "110", fee: "15", actualTotal: "5420", grossDisposalProceeds: "5500" });
  trade({ instrumentId: "bond", accountId: "b", date: "2023-01-01", quantity: "1000", quote: "100" });
  trade({ instrumentId: "bond", date: "2026-06-02", quantity: "1000", actualTotal: "0" });
  trade({ instrumentId: "bond", date: "2026-06-03", action: "redemption", quantity: "1000", quote: "100", actualTotal: "0" });
  trade({ date: "2026-06-04" });
  db.exec("INSERT INTO tax_residence VALUES(1,'IT');");
  mutateRecord(db, "instruments", ["bond"], { taxSetting: { mode: "manual", manualRate: "26", effectiveDate: "2026-01-01" } });

  const response = await inject("/api/reports/instruments/bond?from=2026-01-01&to=2026-08-31&accountIds=a");
  assert.equal(response.statusCode, 200, response.body);
  const result = response.json();
  assert.equal(result.instrument.id, "bond");
  assert.deepEqual(result.holdings.map((row: any) => row.accountId), ["a"]);
  assert.deepEqual(result.purchases.map((row: any) => row.date), ["2026-06-02"]);
  assert.deepEqual(result.disposals.map((row: any) => [row.allocatedCost, row.gainBeforeSaleFees, row.gainBeforeSaleFeesPercentage, row.profitLoss, row.percentage]), [
    ["5000", "500", "10", "420", "8.4"],
    ["0", "1000", null, "0", null],
  ]);
  assert.deepEqual(result.disposals.map((row: any) => row.estimatedAfterTaxGain), ["358.9", null]);
  assert.equal(result.disposals[0].estimatedAfterTaxGainPercentage, "7.178");

  const history = await inject("/api/reports/instruments/bond?history=true&to=2026-08-31&accountIds=a");
  assert.equal(history.statusCode, 200, history.body);
  assert.equal(history.json().from, "2024-01-01");
  db.exec("DELETE FROM instrument_tax_settings;");
  const withoutRates = await inject("/api/reports/instruments/bond?from=2026-01-01&to=2026-08-31&accountIds=a");
  assert.equal(withoutRates.json().disposals[0].estimatedAfterTaxGain, null);
  assert.match(withoutRates.json().disposals[0].estimate.missingInput, /bond tax eligibility/i);
});

test("realized disposals allocate purchase fees, retain full precision and include both period boundaries", async t => {
  const { db, trade, report } = await setup(t);
  trade({ fee: "10" });
  trade({ date: "2026-01-01", action: "sell", quantity: "40", quote: "12", fee: "5" });
  trade({ date: "2026-12-31", action: "sell", quantity: "60", quote: "11", fee: "6" });
  trade({ date: "2027-01-01", quantity: "1", quote: "0" });
  trade({ date: "2027-01-02", action: "sell", quantity: "1", quote: "999" });
  const before = JSON.stringify([listRecords(db, "transactions"), listRecords(db, "prices"), listRecords(db, "cash")]);
  const r = await report();
  assert.deepEqual(r.disposals.map((d: any) => [d.date, d.netProceeds, d.allocatedCost, d.fees, d.profitLoss]), [
    ["2026-01-01", "475", "404", "5", "71"], ["2026-12-31", "654", "606", "6", "48"],
  ]);
  assert.equal(r.total.profitLoss, "119"); assert.equal(r.total.allocatedCost, "1010");
  assert.equal(r.total.percentage, "11.78217821782178217821782178217821782178");
  assert.equal(r.disposals[0].percentage, "17.57425742574257425742574257425742574257");
  assert.equal(r.byInstrument[0].profitLoss, "119"); assert.equal(r.byAccount[0].profitLoss, "119");
  assert.equal(before, JSON.stringify([listRecords(db, "transactions"), listRecords(db, "prices"), listRecords(db, "cash")]));
});

test("actual totals including zero override quote and fee while calculated proceeds can be negative", async t => {
  const { app, trade, report , inject} = await setup(t);
  trade({ quantity: "12", quote: "100" });
  const invalid = await inject({ method: "POST", url: "/api/transactions", headers: { host: "localhost" }, payload: { accountId: "a", instrumentId: "i", date: "2026-01-04", action: "sell", quantity: "1", quote: "1", fee: "0", actualTotal: "-1" } });
  assert.equal(invalid.statusCode, 422);
  assert.equal(invalid.json().errors[0].field, "actualTotal");
  trade({ date: "2026-01-01", action: "sell", quantity: "10", quote: "120", fee: "5", actualTotal: "1190" });
  trade({ date: "2026-01-02", action: "sell", quantity: "1", quote: "120", fee: "5", actualTotal: "0" });
  trade({ date: "2026-01-03", action: "redemption", quantity: "1", quote: "0", fee: "5" });
  const r = await report();
  assert.deepEqual(r.disposals.map((d: any) => [d.netProceeds, d.allocatedCost, d.profitLoss, d.percentage]), [
    ["1190", "1000", "190", "19"], ["0", "100", "-100", "-100"], ["-5", "100", "-105", "-105"],
  ]);
});

test("percentage quotations and embedded settlement components remain authoritative", async t => {
  const { trade, report } = await setup(t);
  trade({ instrumentId: "bond", quantity: "1000", quote: "98", fee: "2" });
  trade({ instrumentId: "bond", date: "2026-01-01", action: "redemption", quantity: "1000", quote: "100" });
  assert.equal((await report()).total.profitLoss, "18");
});

test("zero cost retains EUR result and makes percentage unavailable, including empty selections", async t => {
  const { trade, report } = await setup(t);
  trade({ quantity: "1", quote: "999", fee: "7", actualTotal: "0" });
  trade({ date: "2026-01-01", action: "sell", quantity: "1", quote: "10" });
  const r = await report();
  assert.equal(r.total.profitLoss, "10"); assert.equal(r.total.percentage, null);
  assert.equal(r.disposals[0].percentage, null);
  const empty = await report("from=2025-01-01&to=2025-12-31");
  assert.deepEqual(empty.total, { netProceeds: "0", allocatedCost: "0", fees: "0", profitLoss: "0", percentage: null });
  assert.deepEqual(empty.disposals, []);
});

test("account cost histories stay separate and closed accounts do not require observations", async t => {
  const { db, trade, report } = await setup(t);
  trade({ quantity: "10", quote: "100" });
  trade({ accountId: "b", quantity: "10", quote: "150" });
  trade({ date: "2026-01-01", action: "sell", quantity: "10", quote: "120" });
  trade({ accountId: "b", date: "2026-01-01", action: "sell", quantity: "10", quote: "140" });
  mutateRecord(db, "accounts", ["b"], { trackingEnd: "2026-01-31" });
  db.exec("DELETE FROM prices; DELETE FROM cash_snapshots");
  const r = await report();
  assert.equal(r.total.profitLoss, "100"); assert.equal(r.total.allocatedCost, "2500"); assert.equal(r.total.percentage, "4");
  assert.deepEqual(r.byAccount.map((a: any) => a.profitLoss), ["200", "-100"]);
  assert.deepEqual(await report("from=2026-01-01&to=2026-12-31&includeCash=false"), r);
  assert.equal((await report("from=2026-01-01&to=2026-12-31&accountIds=b")).total.profitLoss, "-100");
  assert.equal((await report("from=2026-01-01&to=2026-12-31&assetTypes=bond")).total.profitLoss, "0");
});

test("corrections, deletion and valid same-day reordering recalculate disposal costs", async t => {
  const { db, trade, report } = await setup(t);
  trade({ quantity: "10", quote: "10" });
  trade({ date: "2026-01-01", action: "sell", quantity: "5", quote: "30" });
  trade({ date: "2026-01-01", quantity: "10", quote: "20" });
  const transactions = listRecords(db, "transactions");
  const buy = transactions[0], sell = transactions[1], laterBuy = transactions[2];
  assert.equal((await report()).total.profitLoss, "100");
  reorder(db, { accountId: "a", instrumentId: "i", date: "2026-01-01", transactionIds: [laterBuy.id, sell.id] });
  assert.equal((await report()).total.profitLoss, "75");
  mutateRecord(db, "transactions", [buy.id], { quote: "20" });
  assert.equal((await report()).total.profitLoss, "50");
  mutateRecord(db, "transactions", [laterBuy.id]);
  assert.equal((await report()).total.profitLoss, "50");
  assert.throws(() => mutateRecord(db, "transactions", [buy.id]), /disposes/);
  assert.equal((await report()).total.profitLoss, "50");
});

test("fractional quantities preserve unrounded cost allocations and clear final remaining cost", async t => {
  const { trade, report } = await setup(t);
  trade({ quantity: "0.3", quote: "0.2", fee: "0.01" });
  trade({ date: "2026-01-01", action: "sell", quantity: "0.1", quote: "0.5" });
  trade({ date: "2026-01-02", action: "sell", quantity: "0.2", quote: "0.5" });
  const r = await report();
  assert.equal(r.total.allocatedCost, "0.07"); assert.equal(r.total.profitLoss, "0.08");
});

test("realized API rejects invalid dates, ranges, asset types and cash settings", async t => {
  const { app , inject} = await setup(t);
  for (const query of ["from=2026-02-30&to=2026-03-01", "from=2026-02-01&to=2026-01-01", "from=x&to=y", "from=2026-01-01&to=2026-02-01&assetTypes=wrong", "from=2026-01-01&to=2026-02-01&includeCash=no"]) {
    assert.equal((await inject("/api/reports/realized?" + query)).statusCode, 422);
  }
});
