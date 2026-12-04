import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import SQLite from "better-sqlite3";
import { migrations } from "@financial-life/data/migrations";
import { migrate, openDatabase } from "@financial-life/data/node/db";
import {
  checksum, createBackup, previewRestore, restoreBackup, validateBackup,
} from "@financial-life/data/node/backups";
import { enrollReplica, freezeChanges, initializeReplica, replicaStatus } from "../packages/sync/src/local.ts";
import { reconcile } from "../packages/sync/src/merge.ts";
import { canonical, locator } from "../packages/sync/src/protocol.ts";

const configuration = { staleDays: 7, priceDateGapDays: 8 };
const identity = { datasetId: "disposable", generationId: "disposable-generation" };
const legacyFixture = JSON.parse(readFileSync(new URL("../apps/mobile/src/native-fixture.json", import.meta.url), "utf8")).backup;
const fixtureInstrument = legacyFixture.data.instruments[0].id;

function legacyDatabase() {
  const db = new SQLite(":memory:");
  db.pragma("foreign_keys = ON");
  migrate(db, migrations.filter(({ version }) => version <= 14));
  for (const [table, rows] of Object.entries(legacyFixture.data)) {
    const columns = (db.pragma(`table_info(${table})`) as {name:string}[]).map(column => column.name);
    if (!columns.length) continue;
    const insert = db.prepare(`INSERT INTO ${table} (${columns.join(",")}) VALUES (${columns.map(() => "?").join(",")})`);
    for (const row of rows as Record<string, string | number | null>[]) insert.run(...columns.map(column => row[column]));
  }
  db.exec(`
    INSERT INTO accounts (id,name,institution,kind) VALUES ('account','Broker','Example','broker');
    INSERT INTO instruments (id,name,quotation,asset_type,exposure,default_broker_id) VALUES
      ('overridden','Override','per-unit','etf','mixed','account'),
      ('carried','Carried','per-unit','etf','equity','account'),
      ('switched','Switched','percentage','bond','government-bonds','account');
    INSERT INTO transactions (id,account_id,instrument_id,date,within_day_order,action,quantity,quote,fee,actual_total,note,transaction_ref)
    VALUES ('buy','account','overridden','2020-01-02',1,'buy','10','100','5',NULL,'','Broker buy'),
           ('sale','account','overridden','2021-01-02',1,'sell','5','110','1','530','History','Broker sale');
    INSERT INTO prices VALUES ('overridden','2021-01-02','111');
    INSERT INTO cash_snapshots VALUES ('account','2021-01-02','5000');
    INSERT INTO income VALUES ('income','2024-01-01','account','overridden','dividend','47','Net receipt');
    INSERT INTO import_receipts VALUES ('import','fingerprint','{"importId":"import","created":2,"skipped":1}');
    INSERT INTO eodhd_results VALUES ('overridden','ETF','MI','2021-01-02','111');
    INSERT INTO eodhd_receipts VALUES ('fetch','fingerprint','{"saved":1}');
    UPDATE sale_tax_default_rates SET rate='12.5' WHERE asset_type='bond';
    INSERT INTO sale_tax_default_rates VALUES ('etf','26');
    INSERT INTO sale_tax_instrument_overrides VALUES ('overridden','0');
  `);
  return db;
}

test("schema upgrade preserves linked legacy rows and accepts the new classifications", t => {
  const db = legacyDatabase();
  t.after(() => db.close());
  // An installed replica already has triggers that reference the classification columns.
  db.exec(`CREATE TRIGGER sync_capture_instruments_update AFTER UPDATE ON instruments
    WHEN OLD.asset_type IS NOT NEW.asset_type OR OLD.exposure IS NOT NEW.exposure
    BEGIN SELECT 1; END;`);
  const reviews = db.prepare("SELECT * FROM review_checks").all();
  assert.ok(reviews.length > 0);
  migrate(db);
  assert.deepEqual(db.prepare("SELECT * FROM review_checks").all(), reviews);
  assert.doesNotThrow(() => db.exec("INSERT INTO instruments (id,name,quotation,asset_type,exposure) VALUES ('gold','Gold','per-unit','etc','commodities'),('note','Note','per-unit','etn','other'),('div','Diversified','per-unit','etf','diversified-bonds')"));
  assert.deepEqual(db.pragma("foreign_key_check"), []);
  assert.equal(db.prepare("SELECT rate FROM sale_tax_instrument_overrides WHERE instrument_id='overridden'").pluck().get(), "0");
  assert.equal(db.prepare("SELECT gross_disposal_proceeds FROM transactions WHERE id='sale'").pluck().get(), null);
  assert.ok(db.prepare("SELECT 1 FROM sqlite_schema WHERE name='sync_capture_instruments_update'").get());
  assert.throws(() => db.exec("UPDATE instruments SET exposure='equity' WHERE id='switched'"), /CHECK/);
});

test("migration preview requires choices and restores a complete copy with historical rates", t => {
  const dir = mkdtempSync(join(tmpdir(), "disposal-tax-"));
  const sourcePath = join(dir, "legacy.json"), outputPath = join(dir, "migrated.json");
  const source = legacyDatabase(), desktop = openDatabase(":memory:");
  t.after(() => { source.close(); desktop.close(); rmSync(dir, { recursive: true, force: true }); });
  const tables = (source.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'").pluck().all() as string[])
    .filter(name => !["backup_recovery", "dataset_generation", "restore_operations"].includes(name));
  const data = Object.fromEntries(tables.map(table => [table, source.prepare(`SELECT * FROM ${table}`).all()]));
  const legacy = { application: "Financial Life", formatVersion: 1, applicationVersion: "0.1.0", createdAt: "2026-04-04T00:00:00.000Z", configuration, data, checksum: "" };
  legacy.checksum = checksum(legacy);
  const original = JSON.stringify(legacy);
  writeFileSync(sourcePath, original);
  const command = (...args: string[]) => execFileSync(process.execPath, ["scripts/migrate-disposal-tax.mjs", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const preview = JSON.parse(command("preview", sourcePath));
  assert.deepEqual(preview.assetTypeRates, [
    { assetType: "bond", rate: "12.5", instruments: [{ id: "switched", name: "Switched" }] },
    { assetType: "etf", rate: "26", instruments: [{ id: "carried", name: "Carried" }] },
  ]);
  const overrides = [
    { instrumentId: fixtureInstrument, instrumentName: "Example government bond", rate: "12.5" },
    { instrumentId: "overridden", instrumentName: "Override", rate: "0" },
  ];
  assert.deepEqual(preview.instrumentOverrides, overrides.sort((a, b) => a.instrumentId.localeCompare(b.instrumentId)));
  assert.throws(() => command("apply", sourcePath, outputPath, preview.token, "etf=carry"), /bond/);
  assert.throws(() => command("apply", sourcePath, outputPath, "old", "etf=carry", "bond=default"), /preview/i);
  command("apply", sourcePath, outputPath, preview.token, "etf=carry", "bond=default");
  assert.equal(readFileSync(sourcePath, "utf8"), original);
  assert.throws(() => command("apply", sourcePath, outputPath, preview.token, "etf=carry", "bond=default"), /exists/i);
  assert.throws(() => command("preview", outputPath), /already migrated/i);
  const backup = validateBackup(JSON.parse(readFileSync(outputPath, "utf8")));
  const restore = previewRestore(desktop, backup, configuration);
  assert.equal(restoreBackup(desktop, backup, configuration, restore.token, "migration").status, "succeeded");
  const result = createBackup(desktop, configuration);
  for (const [table, rows] of Object.entries(data)) {
    if (table.startsWith("sale_tax_")) continue;
    const expected = table === "transactions" ? rows.map(row => ({ ...row as object, gross_disposal_proceeds: null })) : rows;
    assert.deepEqual(backup.data[table].map(canonical).sort(), expected.map(canonical).sort(), table);
    // Restore recalculates current review status. Retained evidence and decisions still match.
    const durable = (row: Record<string, unknown>) => Object.fromEntries(
      Object.entries(row).filter(([field]) => !(
        (table === "monthly_reviews" && ["status", "stale_days"].includes(field))
        || (table === "review_accounts" && field === "status")
        || (table === "review_checks" && field === "needs_review")
      )),
    );
    const restored = result.data[table].map(row => canonical(durable(row)));
    for (const row of expected)
      assert.ok(restored.includes(canonical(durable(row as Record<string, unknown>))), table);
  }
  assert.deepEqual(result.configuration, configuration);
  assert.deepEqual(result.data.sale_tax_default_rates, []);
  assert.deepEqual(result.data.sale_tax_instrument_overrides, []);
  assert.deepEqual(Object.fromEntries(result.data.instrument_tax_settings.map(row => [
    row.instrument_id, [row.effective_date, row.mode, row.manual_rate],
  ])), {
    carried: ["0001-01-01", "manual", "26"],
    [fixtureInstrument]: ["0001-01-01", "manual", "12.5"],
    overridden: ["0001-01-01", "manual", "0"],
    switched: ["0001-01-01", "default", null],
  });
});

test("sync preserves new tax inputs while merging historical transaction rows", t => {
  const db = legacyDatabase();
  t.after(() => db.close());
  db.exec("UPDATE transactions SET note='Prior mobile edit' WHERE id='sale'");
  const oldSale = db.prepare("SELECT * FROM transactions WHERE id='sale'").get() as Record<string, string | number | null>;
  db.exec(`
    CREATE TABLE sync_meta (singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL);
    INSERT INTO sync_meta VALUES (1,2);
    CREATE TABLE sync_journal (seq INTEGER PRIMARY KEY AUTOINCREMENT,record_key TEXT NOT NULL,change_json TEXT NOT NULL) STRICT;
    CREATE TRIGGER sync_capture_transactions_update AFTER UPDATE ON transactions
      BEGIN SELECT RAISE(ABORT,'Transaction capture still uses the old schema'); END;
  `);
  const edit = { table: "transactions" as const, key: ["sale"], rows: [oldSale] };
  db.prepare("INSERT INTO sync_journal(record_key,change_json) VALUES (?,?)").run(locator(edit), canonical(edit));
  migrate(db);
  initializeReplica(db);
  assert.equal(replicaStatus(db).pendingChanges, 1);
  const baseline = createBackup(db, configuration);
  enrollReplica(db, identity, baseline, []);
  const oldBatch = freezeChanges(db)!;
  assert.deepEqual(oldBatch.changes, [edit]);
  const historical = reconcile(baseline, identity, [oldBatch], validateBackup);
  assert.equal(historical.status, "ready");
  if (historical.status !== "ready") return;
  const oldSaleOnDesktop = historical.backup.data.transactions.find(row => row.id === "sale");
  assert.equal(oldSaleOnDesktop?.note, "Prior mobile edit");
  assert.equal(oldSaleOnDesktop?.gross_disposal_proceeds, null);
  db.exec(`
    INSERT INTO tax_residence VALUES (1,'IT');
    INSERT INTO instrument_tax_settings VALUES ('overridden','2020-01-01','default',NULL,NULL,'0');
    UPDATE transactions SET gross_disposal_proceeds='550' WHERE id='sale';
  `);
  assert.equal(replicaStatus(db).pendingChanges, 3);
  const result = reconcile(baseline, identity, [oldBatch, freezeChanges(db)], validateBackup);
  assert.equal(result.status, "ready");
  if (result.status !== "ready") return;
  const migratedSale = result.backup.data.transactions.find(row => row.id === "sale");
  assert.equal(migratedSale?.gross_disposal_proceeds, "550");
  assert.equal(migratedSale?.note, "Prior mobile edit");
  assert.equal(result.backup.data.instrument_tax_settings[0].qualifying_public_debt_share, "0");
  assert.equal(result.backup.data.tax_residence[0].country, "IT");
});
