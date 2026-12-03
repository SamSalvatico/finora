import assert from "node:assert/strict";
import { test } from "node:test";
import { openDatabase } from "@financial-life/data/node/db";
import { createMetadata, mutateRecord, saveManualTransaction } from "@financial-life/data/node/records";
import { createAuthenticatedApi } from "./helpers/authenticated-api.ts";

test("sale tax estimates use the recorded settlement, fallback fees, and the current rate", async t => {
  const db = openDatabase(":memory:");
  const { app, inject } = await createAuthenticatedApi({ db });
  t.after(async () => { await app.close(); db.close(); });
  const account = createMetadata(db, "accounts", { name: "Broker", institution: "Bank", kind: "broker" });
  const instrument = createMetadata(db, "instruments", { name: "ETF", assetType: "etf", quotation: "per-unit" });
  const trade = { accountId: account.id, instrumentId: instrument.id, date: "2026-10-01", quantity: "1", quote: "15", fee: "0", actualTotal: null };
  const buy = saveManualTransaction(db, { ...trade, action: "buy", quantity: "5", quote: "10" });
  const sell = (actualTotal: string | null, fee = "0", quote = "15") => saveManualTransaction(db, { ...trade, action: "sell", actualTotal, fee, quote });
  const estimate = (id: string) => inject(`/api/transactions/${id}/sale-tax-estimate`);
  const sale = sell("15", "1");
  const missing = await estimate(sale.id);
  assert.equal(missing.statusCode, 200, missing.body);
  assert.equal(missing.json().estimatedTax, null);
  assert.equal((await estimate(buy.id)).statusCode, 404);

  const setRate = (etf: string) => inject({ method: "PATCH", url: "/api/sale-tax-rates", payload: { etf } });
  assert.equal((await setRate("26")).statusCode, 200);
  assert.deepEqual((await estimate(sale.id)).json(), {
    transactionId: sale.id, proceedsSource: "settlement", netProceeds: "15", allocatedCost: "10",
    profitLoss: "5", rateSource: "asset-type", rate: "26", estimatedTax: "1.30",
  });
  for (const [proceeds, fee, quote, source, expected] of [
    ["13.70", "0", "15", "settlement", "0.96"],
    [null, "1", "15", "quote", "1.04"],
    ["0", "0", "15", "settlement", "0.00"],
    [null, "1", "11", "quote", "0.00"],
  ] as const) {
    const result = await estimate(sell(proceeds, fee, quote).id);
    assert.equal(result.statusCode, 200, result.body);
    assert.equal(result.json().proceedsSource, source);
    assert.equal(result.json().estimatedTax, expected);
  }
  assert.equal((await setRate("30")).statusCode, 200);
  assert.equal((await estimate(sale.id)).json().estimatedTax, "1.50");
  mutateRecord(db, "instruments", [instrument.id], { saleTaxRateOverride: "0" });
  const overridden = (await estimate(sale.id)).json();
  assert.equal(overridden.rateSource, "instrument");
  assert.equal(overridden.estimatedTax, "0.00");
});

test("partial bond sales use the account's corrected cost in same-day order", async t => {
  const db = openDatabase(":memory:");
  const { app, inject } = await createAuthenticatedApi({ db });
  t.after(async () => { await app.close(); db.close(); });
  const broker = createMetadata(db, "accounts", { name: "Broker", institution: "Bank", kind: "broker" });
  const other = createMetadata(db, "accounts", { name: "Other broker", institution: "Bank", kind: "broker" });
  const instrument = createMetadata(db, "instruments", { name: "Bond", assetType: "bond", quotation: "percentage", saleTaxRateOverride: "26" });
  const trade = { accountId: broker.id, instrumentId: instrument.id, date: "2026-10-01", quantity: "200", quote: "100", fee: "2", actualTotal: null };
  const buy = saveManualTransaction(db, { ...trade, action: "buy" });
  saveManualTransaction(db, { ...trade, accountId: other.id, action: "buy", quote: "70" });
  const sale = saveManualTransaction(db, { ...trade, action: "sell", quantity: "100", quote: "110", fee: "1" });
  saveManualTransaction(db, { ...trade, action: "buy", quote: "120" });
  const estimate = () => inject(`/api/transactions/${sale.id}/sale-tax-estimate`);
  const result = await estimate();
  assert.equal(result.statusCode, 200, result.body);
  assert.equal(result.json().allocatedCost, "101");
  assert.equal(result.json().estimatedTax, "2.08");
  mutateRecord(db, "transactions", [buy.id], { quote: "98" });
  const corrected = (await estimate()).json();
  assert.equal(corrected.allocatedCost, "99");
  assert.equal(corrected.estimatedTax, "2.60");
});
