import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "@financial-life/data/node/db";
import { createAuthenticatedApi } from "./helpers/authenticated-api.ts";
import { createMetadata, saveBatch, mutateRecord } from "@financial-life/data/node/records";

async function fixture(path = ":memory:") {
  const db = openDatabase(path);
  const account = createMetadata(db, "accounts", { name: "Selected broker", institution: "Bank", kind: "broker" });
  const other = createMetadata(db, "accounts", { name: "Excluded broker", institution: "Bank", kind: "broker" });
  const instrument = createMetadata(db, "instruments", { name: "Equity ETF", assetType: "etf", quotation: "per-unit", exposure: "equity" });
  saveBatch(db, { kind: "transactions", rows: [{ date: "2024-01-01", accountId: account.id, instrumentId: instrument.id, action: "buy", quantity: "10", quote: "100", fee: "0", actualTotal: null }] });
  saveBatch(db, { kind: "transactions", rows: [{ date: "2024-01-01", accountId: other.id, instrumentId: instrument.id, action: "buy", quantity: "100", quote: "100", fee: "0", actualTotal: null }] });
  const {app, inject} = await createAuthenticatedApi({ db });
  const call = (method: "GET" | "PUT" | "POST", url: string, payload?: unknown) => inject({ method, url, payload: payload as any, headers: { host: "localhost" } });
  const configuration = { accountIds: [account.id], targets: { equity: "50", "government-bonds": "50" } };
  return { db, app, account, other, instrument, call, configuration, close: async () => { await app.close(); db.close(); } };
}

test("planner requires explicit saved scope and excludes all cash and unrelated report filters", async () => {
  const s = await fixture();
  try {
    const empty = await s.call("GET", "/api/planning");
    assert.equal(empty.statusCode, 200);
    assert.equal(empty.json(), null);
    const unsaved = (await s.call("POST", "/api/planning/simulate", { date: "2024-01-02", contribution: "1000" })).json();
    assert.ok(unsaved.blockers.length);
    assert.equal(unsaved.currentTotal, null);
    assert.equal((await s.call("PUT", "/api/planning", s.configuration)).statusCode, 200);
    const plan = (await s.call("POST", "/api/planning/simulate", { date: "2024-01-02", contribution: "1000" })).json();
    assert.equal(plan.currentTotal, "1000");
    assert.equal(plan.projectedTotal, "2000");
    assert.equal(plan.rows.find((row: any) => row.exposure === "government-bonds").contribution, "1000.00");
    saveBatch(s.db, { kind: "cash", rows: [{ date: "2024-01-01", accountId: s.account.id, balance: "-9999" }] });
    const after = (await s.call("POST", "/api/planning/simulate", { date: "2024-01-02", contribution: "1000" })).json();
    assert.equal(after.currentTotal, "1000");
    assert.equal(after.complete, true);
    assert.equal((await s.call("POST", "/api/planning/simulate", { date: "2024-01-02", contribution: "1000", accountIds: [s.other.id] })).statusCode, 400);
  } finally { await s.close(); }
});

test("invalid target drafts never replace the saved configuration", async () => {
  const s = await fixture();
  try {
    assert.equal((await s.call("PUT", "/api/planning", s.configuration)).statusCode, 200);
    const original = (await s.call("GET", "/api/planning")).json();
    for (const payload of [
      { ...s.configuration, targets: { equity: "99.99" } },
      { ...s.configuration, targets: { equity: "100.01" } },
      { ...s.configuration, targets: { equity: "100.000" } },
      { ...s.configuration, targets: { equity: "-1", mixed: "101" } },
      { ...s.configuration, targets: { equity: 100 } },
      { ...s.configuration, accountIds: [] },
      { ...s.configuration, accountIds: ["missing"] },
      { ...s.configuration, accountIds: [s.account.id, s.account.id] },
    ]) {
      assert.ok((await s.call("PUT", "/api/planning", payload)).statusCode >= 400);
      assert.deepEqual((await s.call("GET", "/api/planning")).json(), original);
    }
  } finally { await s.close(); }
});

test("missing prices block budgets while retaining partial subtotals and editable targets", async () => {
  const s = await fixture();
  try {
    s.db.exec("DELETE FROM prices");
    assert.equal((await s.call("PUT", "/api/planning", s.configuration)).statusCode, 200);
    const second = createMetadata(s.db, "instruments", { name: "Known holding", assetType: "etf", quotation: "per-unit", exposure: "mixed" });
    saveBatch(s.db, { kind: "transactions", rows: [{ date: "2024-01-01", accountId: s.account.id, instrumentId: second.id, action: "buy", quantity: "1", quote: "20", fee: "0", actualTotal: null }] });
    const plan = (await s.call("POST", "/api/planning/simulate", { date: "2024-01-02", contribution: "100" })).json();
    assert.equal(plan.complete, false);
    assert.equal(plan.knownSubtotal, "20");
    assert.equal(plan.rows.find((row: any) => row.exposure === "equity").currentValue, null);
    assert.equal(plan.rows.find((row: any) => row.exposure === "mixed").currentValue, "20");
    assert.ok(plan.blockers.some((text: string) => text.includes("Equity ETF")));
    assert.ok(plan.rows.every((row: any) => row.contribution === null && row.currentWeight === null));
  } finally { await s.close(); }
});

test("historical simulation excludes later prices and transactions and respects tracking dates", async () => {
  const s = await fixture();
  try {
    await s.call("PUT", "/api/planning", s.configuration);
    saveBatch(s.db, { kind: "prices", rows: [{ date: "2024-02-01", instrumentId: s.instrument.id, quote: "200" }] });
    saveBatch(s.db, { kind: "transactions", rows: [{ date: "2024-02-01", accountId: s.account.id, instrumentId: s.instrument.id, action: "buy", quantity: "1", quote: "200", fee: "0", actualTotal: null }] });
    const plan = (await s.call("POST", "/api/planning/simulate", { date: "2024-01-02", contribution: "0" })).json();
    assert.equal(plan.currentTotal, "1000");
    assert.equal(plan.holdings[0].priceDate, "2024-01-01");
    mutateRecord(s.db, "accounts", [s.account.id], { trackingStart: "2024-01-03" });
    assert.equal((await s.call("POST", "/api/planning/simulate", { date: "2024-01-02", contribution: "0" })).json().currentTotal, "0");
    assert.ok((await s.call("POST", "/api/planning/simulate", { date: "9999-01-01", contribution: "0" })).statusCode >= 400);
    assert.ok((await s.call("POST", "/api/planning/simulate", { date: "2024-02-30", contribution: "0" })).statusCode >= 400);
  } finally { await s.close(); }
});

test("new accounts remain excluded and unavailable saved account references require review", async () => {
  const s = await fixture();
  try {
    await s.call("PUT", "/api/planning", s.configuration);
    const added = createMetadata(s.db, "accounts", { name: "New account", institution: "Bank", kind: "bank" });
    assert.deepEqual((await s.call("GET", "/api/planning")).json().accountIds, [s.account.id]);
    assert.equal((await s.call("POST", "/api/planning/simulate", { date: "2024-01-02", contribution: "0" })).json().currentTotal, "1000");
    await s.call("PUT", "/api/planning", { ...s.configuration, accountIds: [s.account.id, added.id] });
    mutateRecord(s.db, "accounts", [added.id]);
    const invalid = (await s.call("POST", "/api/planning/simulate", { date: "2024-01-02", contribution: "100" })).json();
    assert.equal(invalid.complete, false);
    assert.equal(invalid.currentTotal, null);
    assert.ok(invalid.blockers.some((text: string) => /scope|account/i.test(text)));
    assert.ok(invalid.configuration.accountIds.includes(added.id));
  } finally { await s.close(); }
});

test("record corrections recalculate using current classifications and unchanged targets", async () => {
  const s = await fixture();
  try {
    await s.call("PUT", "/api/planning", s.configuration);
    mutateRecord(s.db, "instruments", [s.instrument.id], { exposure: "unspecified" });
    mutateRecord(s.db, "prices", [s.instrument.id, "2024-01-01"], { quote: "120" });
    const plan = (await s.call("POST", "/api/planning/simulate", { date: "2024-01-02", contribution: "100" })).json();
    assert.equal(plan.currentTotal, "1200");
    assert.equal(plan.rows.find((row: any) => row.exposure === "unspecified").currentValue, "1200");
    assert.equal(plan.configuration.targets.equity, "50");
    assert.equal(plan.rows.find((row: any) => row.exposure === "unspecified").contribution, "0.00");
  } finally { await s.close(); }
});

test("simulations do not write financial records or temporary inputs", async () => {
  const s = await fixture();
  try {
    await s.call("PUT", "/api/planning", s.configuration);
    const before = s.db.serialize();
    for (const contribution of ["0", "1000", "0.01"]) assert.equal((await s.call("POST", "/api/planning/simulate", { date: "2024-01-02", contribution })).statusCode, 200);
    assert.deepEqual(s.db.serialize(), before);
    for (const contribution of ["-1", "0.001", "1e2", 100]) assert.ok((await s.call("POST", "/api/planning/simulate", { date: "2024-01-02", contribution })).statusCode >= 400);
  } finally { await s.close(); }
});

test("saved targets and explicit scope survive database restart", async () => {
  const directory = mkdtempSync(join(tmpdir(), "financial-life-planning-"));
  const path = join(directory, "test.sqlite");
  const s = await fixture(path);
  const configuration = s.configuration;
  try {
    assert.equal((await s.call("PUT", "/api/planning", configuration)).statusCode, 200);
    await s.close();
    const db = openDatabase(path);
    const {app, inject} = await createAuthenticatedApi({ db });
    try {
      const saved = (await inject({ method: "GET", url: "/api/planning" })).json();
      assert.deepEqual(saved.accountIds, configuration.accountIds);
      assert.equal(saved.targets.equity, "50");
      assert.equal(saved.targets.mixed, "0");
      assert.deepEqual(Object.keys(saved).sort(), ["accountIds", "targets"]);
    } finally { await app.close(); db.close(); }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("a negative holding cannot be hidden by positive holdings in the same exposure", async () => {
  const s = await fixture();
  try {
    await s.call("PUT", "/api/planning", s.configuration);
    const instrument = createMetadata(s.db, "instruments", { name: "Legacy invalid price", assetType: "etf", quotation: "per-unit", exposure: "equity" });
    saveBatch(s.db, { kind: "transactions", rows: [{ accountId: s.account.id, instrumentId: instrument.id, date: "2024-01-01", action: "buy", quantity: "1", quote: "1", fee: "0", actualTotal: null }] });
    // Simulate invalid legacy evidence. The normal record API rejects negative quotes.
    s.db.prepare("UPDATE prices SET quote = '-1' WHERE instrument_id = ?").run(instrument.id);
    const plan = (await s.call("POST", "/api/planning/simulate", { date: "2024-01-02", contribution: "100" })).json();
    assert.ok(plan.blockers.some((message: string) => message.includes("Negative investment value")));
    assert.equal(plan.complete, false);
    assert.ok(plan.rows.every((row: any) => row.contribution === null));
  } finally { await s.close(); }
});
