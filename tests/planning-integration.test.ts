import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import Database from "better-sqlite3";
import { openDatabase } from "@financial-life/data/node/db";
import { contributionPlan, planningConfiguration } from "@financial-life/data/portable/planning";
import { createAuthenticatedApi } from "./helpers/authenticated-api.ts";

const versionSevenMigrations = [
  "001-initial.sql", "002-transaction-references.sql", "003-import-receipts.sql",
  "004-account-cash.sql", "005-instrument-classification.sql", "006-instrument-broker.sql", "007-eodhd.sql",
];
const originalTables = ["accounts", "instruments", "transactions", "prices", "cash_snapshots"];
function seedLegacyRecords(db: Database.Database) {
  db.exec(`INSERT INTO accounts(id,name,institution,kind,tracking_start,holds_cash) VALUES('a','Legacy broker','Recorded institution','broker','2023-01-01',1);
    INSERT INTO instruments(id,name,isin,asset_type,quotation,exposure,default_broker_id,market,eodhd_ticker,eodhd_exchange,eodhd_quotation_confirmed) VALUES('i','Legacy ETF','LEGACY001','etf','per-unit','mixed','a','Recorded market','LEGACY','MI',1);
    INSERT INTO transactions(id,account_id,instrument_id,date,within_day_order,action,quantity,quote,fee,actual_total,note,transaction_ref) VALUES('t','a','i','2024-01-01',7,'buy','1.000000000000000000000000000001','12.340000000000000000000000000001','0.0100','12.350000000000000000000000000001','Retained note','broker-reference');
    INSERT INTO prices(instrument_id,date,quote) VALUES('i','2024-01-01','12.340000000000000000000000000001');
    INSERT INTO cash_snapshots(account_id,date,balance) VALUES('a','2024-01-01','-123.4500');`);
}
async function verifyIntegratedModels(db: Database.Database) {
  assert.ok(Number(db.pragma("user_version", { simple: true })) >= 10);
  for (const table of ["cash_adjustments", "manual_save_receipts", "income", "allocation_configuration"]) {
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table), table);
  }
  db.exec(`INSERT INTO cash_adjustments(transaction_id,account_id,date,amount) VALUES('t','a','2024-01-01','-12.3500');
    INSERT INTO income(id,date,account_id,instrument_id,payment_type,amount,note) VALUES('income','2024-01-02','a','i','dividend','1.2300','Retained income');`);
  const {app, inject} = await createAuthenticatedApi({ db });
  try {
    await app.ready();
    const saved = await inject({ method: "PUT", url: "/api/planning", headers: { host: "localhost" }, payload: { accountIds: ["a"], targets: { mixed: "100" } } });
    assert.equal(saved.statusCode, 200);
    assert.equal((await inject("/api/planning")).json().targets.mixed, "100");
    const simulation = await inject({ method: "POST", url: "/api/planning/simulate", headers: { host: "localhost" }, payload: { date: "2024-01-02", contribution: "0.01" } });
    assert.equal(simulation.statusCode, 200);
    assert.equal(simulation.json().complete, true);
    assert.equal(simulation.json().rows.find((row: any) => row.exposure === "mixed").contribution, "0.01");
    assert.deepEqual(db.pragma("foreign_key_check"), []);
  } finally { await app.close(); }
}

test("fresh databases expose F02, F03 and F04 models through autoload without duplicate registration", async () => {
  const db = openDatabase(":memory:");
  try { seedLegacyRecords(db); await verifyIntegratedModels(db); }
  finally { db.close(); }
});

test("a genuine version-seven database upgrades through 008, 009 and 010 without changing exact records", async () => {
  const directory = mkdtempSync(join(tmpdir(), "financial-life-v7-planning-"));
  const path = join(directory, "legacy.sqlite");
  try {
    const legacy = new Database(path);
    for (const file of versionSevenMigrations) legacy.exec(readFileSync(new URL(import.meta.resolve("@financial-life/data/migrations/" + file)), "utf8"));
    legacy.pragma("user_version = 7");
    seedLegacyRecords(legacy);
    const originalQueries = originalTables.map(table => {
      const columns = (legacy.pragma(`table_info(${table})`) as {name: string}[]).map(column => column.name);
      return `SELECT ${columns.join(",")} FROM ${table}`;
    });
    const before = originalQueries.map(sql => legacy.prepare(sql).all());
    legacy.close();
    const upgraded = openDatabase(path);
    try {
      assert.deepEqual(originalQueries.map(sql => upgraded.prepare(sql).all()), before);
      await verifyIntegratedModels(upgraded);
      upgraded.prepare("UPDATE allocation_configuration SET targets=?").run('{"mixed":"100"}');
    } finally { upgraded.close(); }
    const reopened = openDatabase(path);
    try {
      assert.deepEqual(originalQueries.map(sql => reopened.prepare(sql).all()), before);
      assert.deepEqual((reopened.prepare("SELECT account_ids FROM allocation_configuration").get() as { account_ids: string }).account_ids, '["a"]');
      assert.equal((reopened.prepare("SELECT amount FROM income").get() as { amount: string }).amount, "1.2300");
      assert.equal((reopened.prepare("SELECT amount FROM cash_adjustments").get() as { amount: string }).amount, "-12.3500");
      assert.equal(planningConfiguration(reopened)?.targets.commodities, "0");
      assert.equal(contributionPlan(reopened, "2024-01-02", "1.00").rows.find(row => row.exposure === "mixed")?.contribution, "1.00");
    } finally { reopened.close(); }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
