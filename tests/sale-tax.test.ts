import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { openDatabase } from "@financial-life/data/node/db";
import { checksum, createBackup, previewRestore, restoreBackup, validateBackup } from "@financial-life/data/node/backups";
import { createMetadata, mutateRecord } from "@financial-life/data/node/records";
import { applyReplica, replicaToken } from "../packages/sync/src/apply.ts";
import { enrollReplica, freezeChanges, initializeReplica } from "../packages/sync/src/local.ts";
import { reconcile } from "../packages/sync/src/merge.ts";
import { createAuthenticatedApi } from "./helpers/authenticated-api.ts";

const configuration = { staleDays: 7, priceDateGapDays: 7 };

test("sale tax rates preserve unrelated settings and an explicit zero instrument override", async t => {
  const db = openDatabase(":memory:");
  const { app, inject } = await createAuthenticatedApi({ db });
  t.after(async () => { await app.close(); db.close(); });

  const empty = await inject("/api/sale-tax-rates");
  assert.equal(empty.statusCode, 200, empty.body);
  assert.deepEqual(empty.json(), {});
  const patchRates = (payload: object) => inject({ method: "PATCH", url: "/api/sale-tax-rates", payload });
  assert.deepEqual((await patchRates({ etf: "26", bond: "12.5" })).json(), { etf: "26", bond: "12.5" });
  assert.equal((await patchRates({ etf: "100.01", bond: null })).statusCode, 422);
  assert.deepEqual((await patchRates({ etf: "30" })).json(), { etf: "30", bond: "12.5" });
  assert.deepEqual((await patchRates({ bond: null })).json(), { etf: "30" });

  const create = await inject({ method: "POST", url: "/api/instruments", payload: { name: "ETF", assetType: "etf", quotation: "per-unit", saleTaxRateOverride: "0" } });
  assert.equal(create.statusCode, 201, create.body);
  const id = create.json().id;
  const edit = (payload: object) => inject({ method: "PATCH", url: `/api/instruments/${id}`, payload });
  assert.equal((await edit({ saleTaxRateOverride: "101", name: "Invalid update" })).statusCode, 422);
  assert.deepEqual((await inject("/api/instruments")).json().map((row: { name: string; saleTaxRateOverride?: string }) => [row.name, row.saleTaxRateOverride]), [["ETF", "0"]]);
  assert.equal((await edit({ name: "ETF renamed" })).statusCode, 200);
  assert.equal((await inject("/api/instruments")).json()[0].saleTaxRateOverride, "0");
  assert.equal((await edit({ saleTaxRateOverride: null })).statusCode, 200);
  assert.equal((await inject("/api/instruments")).json()[0].saleTaxRateOverride, undefined);
});

test("legacy backups restore with unset rates and retain checksum verification", t => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());
  const legacy = createBackup(db, configuration);
  delete legacy.data.sale_tax_default_rates;
  delete legacy.data.sale_tax_instrument_overrides;
  legacy.checksum = checksum(legacy);
  assert.throws(() => validateBackup({ ...legacy, checksum: "0".repeat(64) }), /checksum/);
  const preview = previewRestore(db, legacy, configuration);
  restoreBackup(db, legacy, configuration, preview.token, "legacy");
  const restored = createBackup(db, configuration);
  assert.deepEqual(restored.data.sale_tax_default_rates, []);
  assert.deepEqual(restored.data.sale_tax_instrument_overrides, []);
  restored.data.sale_tax_default_rates = [{ asset_type: "etf", rate: "101" }];
  restored.checksum = checksum(restored);
  assert.throws(() => validateBackup(restored), /rate/i);
});

test("sync applies rate changes and portable instrument edits preserve the override", t => {
  const source = openDatabase(":memory:"), target = openDatabase(":memory:");
  t.after(() => { source.close(); target.close(); });
  const instrument = createMetadata(source, "instruments", { name: "ETF", assetType: "etf", quotation: "per-unit" });
  const original = createBackup(source, configuration);
  delete original.data.sale_tax_default_rates;
  delete original.data.sale_tax_instrument_overrides;
  original.checksum = checksum(original);
  const identity = { datasetId: "test-rates", generationId: "generation" };
  for (const db of [source, target]) {
    initializeReplica(db);
    enrollReplica(db, identity, validateBackup(original));
  }
  source.prepare("INSERT INTO sale_tax_default_rates VALUES ('etf', '26')").run();
  mutateRecord(source, "instruments", [instrument.id], { saleTaxRateOverride: "12.5" });
  const setup = freezeChanges(source);
  assert.ok(setup);
  const merged = reconcile(original, identity, [setup], validateBackup);
  assert.equal(merged.status, "ready");
  if (merged.status !== "ready") return;
  applyReplica(target, merged.backup, merged.frontier, replicaToken(target), validateBackup);
  mutateRecord(target, "instruments", [instrument.id], { name: "Corrected name" });
  const result = createBackup(target, configuration);
  assert.deepEqual(result.data.sale_tax_default_rates, [{ asset_type: "etf", rate: "26" }]);
  assert.deepEqual(result.data.sale_tax_instrument_overrides, [{ instrument_id: instrument.id, rate: "12.5" }]);
});

test("changing only a sale tax override preserves completed review checks", t => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());
  const { backup } = JSON.parse(readFileSync(new URL("../apps/mobile/src/native-fixture.json", import.meta.url), "utf8"));
  const preview = previewRestore(db, backup, configuration);
  restoreBackup(db, backup, configuration, preview.token, "reviewed-fixture");
  const checks = db.prepare("SELECT check_key, needs_review FROM review_checks ORDER BY month, account_id, check_key");
  const before = checks.all();
  assert.ok(before.length);
  mutateRecord(db, "instruments", [backup.data.instruments[0].id], { saleTaxRateOverride: "5" });
  assert.deepEqual(checks.all(), before);
});
