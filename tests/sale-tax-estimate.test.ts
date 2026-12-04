import assert from "node:assert/strict";
import { test } from "node:test";
import { openDatabase } from "@financial-life/data/node/db";
import { createMetadata, mutateRecord, saveManualTransaction } from "@financial-life/data/node/records";
import { createAuthenticatedApi } from "./helpers/authenticated-api.ts";

test("dated manual tax can be blank, zero, or replaced by shared stock rules", async t => {
  const db = openDatabase(":memory:");
  const { app, inject } = await createAuthenticatedApi({ db });
  t.after(async () => { await app.close(); db.close(); });
  const account = createMetadata(db, "accounts", { name: "Broker", institution: "Bank", kind: "broker" });
  const instrument = createMetadata(db, "instruments", {
    name: "Shares", assetType: "stock", quotation: "per-unit",
    taxSetting: { mode: "manual", manualRate: null, effectiveDate: "2025-01-01" },
  });
  assert.equal((await inject({ method: "PUT", url: "/api/tax-residence", payload: { country: "IT" } })).statusCode, 200);
  const trade = { accountId: account.id, instrumentId: instrument.id, date: "2025-01-01", quantity: "1", quote: "15", fee: "1", actualTotal: null };
  const buy = saveManualTransaction(db, { ...trade, action: "buy", quantity: "5", quote: "10", fee: "0" });
  const sales = ["2025-02-01", "2025-03-01", "2025-04-01"].map(date => saveManualTransaction(db, { ...trade, date, action: "sell" }));
  const estimate = (id: string) => inject(`/api/transactions/${id}/sale-tax-estimate`);
  assert.equal((await estimate(buy.id)).statusCode, 404);
  saveManualTransaction(db, { ...trade, date: "2024-12-01", action: "buy", fee: "0", quote: "10" });
  const olderSale = saveManualTransaction(db, { ...trade, date: "2024-12-02", action: "sell" });
  assert.match((await estimate(olderSale.id)).json().missingInput, /tax treatment for the disposal date/i);
  const setTax = (taxSetting: object) => inject({ method: "PATCH", url: `/api/instruments/${instrument.id}`, payload: { taxSetting } });
  assert.equal((await setTax({ mode: "manual", manualRate: "101", effectiveDate: "2025-02-01" })).statusCode, 422);
  assert.equal((await setTax({ mode: "manual", manualRate: "0", effectiveDate: "2025-03-01" })).statusCode, 200);
  assert.equal((await setTax({ mode: "default", effectiveDate: "2025-04-01" })).statusCode, 200);
  assert.match((await estimate(sales[0].id)).json().missingInput, /manual rate/i);
  assert.equal((await estimate(sales[1].id)).json().estimatedTax, "0.00");
  assert.equal((await estimate(sales[2].id)).json().estimatedTax, "1.04");
  assert.equal((await setTax({ mode: "manual", manualRate: "50", effectiveDate: "2025-03-01" })).statusCode, 200);
  assert.equal((await estimate(sales[1].id)).json().estimatedTax, "2.00");
  assert.equal((await estimate(sales[2].id)).json().estimatedTax, "1.04");
  assert.deepEqual((await inject("/api/instruments")).json()[0].taxHistory.map((entry: { mode:string; manualRate:string | null }) => [entry.mode, entry.manualRate]), [
    ["manual", null], ["manual", "50"], ["default", null],
  ]);
});

test("partial bond sales use the account's corrected cost in same-day order", async t => {
  const db = openDatabase(":memory:");
  const { app, inject } = await createAuthenticatedApi({ db });
  t.after(async () => { await app.close(); db.close(); });
  const broker = createMetadata(db, "accounts", { name: "Broker", institution: "Bank", kind: "broker" });
  const other = createMetadata(db, "accounts", { name: "Other broker", institution: "Bank", kind: "broker" });
  const instrument = createMetadata(db, "instruments", { name: "Bond", assetType: "bond", quotation: "percentage",
    taxSetting: { mode: "default", bondEligibility: "qualifying", effectiveDate: "2025-01-01" },
  });
  assert.equal((await inject({ method: "PUT", url: "/api/tax-residence", payload: { country: "IT" } })).statusCode, 200);
  const trade = { accountId: broker.id, instrumentId: instrument.id, date: "2026-10-01", quantity: "200", quote: "100", fee: "2", actualTotal: null };
  const buy = saveManualTransaction(db, { ...trade, action: "buy" });
  saveManualTransaction(db, { ...trade, accountId: other.id, action: "buy", quote: "70" });
  const sale = saveManualTransaction(db, { ...trade, action: "sell", quantity: "100", quote: "110", fee: "1" });
  saveManualTransaction(db, { ...trade, action: "buy", quote: "120" });
  const estimate = () => inject(`/api/transactions/${sale.id}/sale-tax-estimate`);
  const result = await estimate();
  assert.equal(result.statusCode, 200, result.body);
  assert.equal(result.json().allocatedCost, "101");
  assert.equal(result.json().estimatedTax, "1.00");
  mutateRecord(db, "transactions", [buy.id], { quote: "98" });
  const corrected = (await estimate()).json();
  assert.equal(corrected.allocatedCost, "99");
  assert.equal(corrected.estimatedTax, "1.25");
});

test("Italian fund estimates use dated public-debt shares and exclude purchase and disposal fees", async t => {
  const db = openDatabase(":memory:");
  const { app, inject } = await createAuthenticatedApi({ db });
  t.after(async () => { await app.close(); db.close(); });
  const account = createMetadata(db, "accounts", { name: "Broker", institution: "Bank", kind: "broker" });
  const baseSetting = { mode: "default", manualRate: null, bondEligibility: null, qualifyingPublicDebtShare: null };
  const creation = await inject({ method: "POST", url: "/api/instruments", payload: {
    name: "ETF", assetType: "etf", exposure: "government-bonds", quotation: "per-unit",
    taxSetting: { ...baseSetting, effectiveDate: "2025-01-01" },
  } });
  assert.equal(creation.statusCode, 201, creation.body);
  const instrument = creation.json();
  const day = (date: string) => ({ accountId: account.id, instrumentId: instrument.id, date, quantity: "1", quote: "200", fee: "5", actualTotal: null });
  saveManualTransaction(db, { ...day("2025-01-01"), action: "buy", quantity: "6", quote: "100", fee: "12" });
  const first = saveManualTransaction(db, { ...day("2025-02-01"), action: "sell" });
  const second = saveManualTransaction(db, { ...day("2025-03-01"), action: "sell" });
  const third = saveManualTransaction(db, { ...day("2025-04-01"), action: "redemption", actualTotal: "170", grossDisposalProceeds: "200" });
  const settled = saveManualTransaction(db, { ...day("2025-05-01"), action: "sell", actualTotal: "170" });
  const estimate = async (id: string) => {
    const response = await inject(`/api/transactions/${id}/sale-tax-estimate`);
    assert.equal(response.statusCode, 200, response.body);
    return response.json();
  };
  assert.match((await estimate(first.id)).missingInput, /tax residence/i);
  assert.equal((await inject({ method: "PUT", url: "/api/tax-residence", payload: { country: "IT" } })).statusCode, 200);
  assert.match((await estimate(first.id)).missingInput, /qualifying public-debt share/i);
  for (const [effectiveDate, qualifyingPublicDebtShare] of [["2025-03-01", "0"], ["2025-04-01", "50"]] as const) {
    const response = await inject({ method: "PATCH", url: `/api/instruments/${instrument.id}`, payload: {
      taxSetting: { ...baseSetting, effectiveDate, qualifyingPublicDebtShare },
    } });
    assert.equal(response.statusCode, 200, response.body);
  }
  assert.match((await estimate(first.id)).missingInput, /qualifying public-debt share/i);
  assert.equal((await estimate(second.id)).estimatedTax, "26.00");
  const redemption = await estimate(third.id);
  assert.equal(redemption.rate, "19.2504");
  assert.equal(redemption.estimatedTax, "19.25");
  assert.equal(redemption.actualSettlement, "170");
  assert.equal(redemption.grossProceeds, "200");
  assert.equal(redemption.taxableGain, "100");
  assert.equal(redemption.profitLoss, "68");
  assert.match((await estimate(settled.id)).missingInput, /proceeds before withholding/i);
  const secondBroker = createMetadata(db, "accounts", { name: "Second broker", institution: "Bank", kind: "broker" });
  saveManualTransaction(db, { ...day("2025-01-01"), accountId: secondBroker.id, action: "buy", actualTotal: "0" });
  const zeroBasis = saveManualTransaction(db, { ...day("2025-05-01"), accountId: secondBroker.id, action: "sell", quote: "0" });
  assert.equal((await estimate(zeroBasis.id)).estimatedTax, "0.00");
  const report = await inject(`/api/reports/instruments/${instrument.id}?history=true&to=2025-12-31`);
  assert.equal(report.statusCode, 200, report.body);
  const reportedRedemption = report.json().disposals.find((row: {transactionId: string}) => row.transactionId === third.id);
  assert.deepEqual(reportedRedemption.estimate, redemption);
  assert.equal(reportedRedemption.estimatedAfterTaxGain, "73.75");
  assert.deepEqual((await inject({ method: "PUT", url: "/api/tax-residence", payload: { country: null } })).json(), { country: null });
  assert.match((await estimate(second.id)).missingInput, /tax residence/i);
});
