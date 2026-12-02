import { test } from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
import { openDatabase, migrate } from "@financial-life/data/node/db";
import { createAuthenticatedApi } from "./helpers/authenticated-api.ts";
import { createMetadata, listRecords } from "@financial-life/data/node/records";
import { previewImport, commitImport } from "@financial-life/data/node/imports";
import { randomUUID } from "node:crypto";

test("stock and exposure combinations are validated on create and edit", async t => {
  const db = openDatabase(":memory:"), {app, inject} = await createAuthenticatedApi({ db });
  t.after(async () => { await app.close(); db.close(); });
  const post = (data: object) => inject({ method: "POST", url: "/api/instruments", headers: { host: "localhost" }, payload: data });
  const stock = await post({ name: "Example stock", assetType: "stock", quotation: "per-unit" });
  assert.equal(stock.statusCode, 201);
  assert.equal(stock.json().exposure, "equity");
  for (const [assetType, exposure] of [["stock", "money-market"], ["stock", "government-bonds"], ["bond", "equity"], ["bond", "money-market"], ["etf", "unknown"]]) {
    const invalid = await post({ name: "Invalid", assetType, exposure, quotation: "per-unit" });
    assert.ok(invalid.statusCode >= 400 && invalid.statusCode < 500);
  }
  for (const [assetType, exposure] of [["etf", "money-market"], ["bond", "government-bonds"], ["bond", "corporate-bonds"], ["fund", "mixed"], ["certificate", "equity"]]) {
    const response = await post({ name: `${assetType} ${exposure}`, assetType, exposure, quotation: "per-unit" });
    assert.equal(response.statusCode, 201); assert.equal(response.json().exposure, exposure);
  }
  const id = stock.json().id;
  const patch = (payload: object) => inject({ method: "PATCH", url: `/api/instruments/${id}`, headers: { host: "localhost" }, payload });
  assert.equal((await patch({ exposure: "money-market" })).statusCode, 422);
  assert.equal((await patch({ assetType: "etf", exposure: "money-market" })).statusCode, 200);
  assert.equal((await patch({ name: "Renamed" })).json().exposure, "money-market");
  assert.equal((await patch({ assetType: "stock" })).statusCode, 422);
  assert.equal((await patch({ assetType: "stock", exposure: "equity" })).statusCode, 200);
  assert.equal((await inject("/api/reports/holdings?date=2026-11-27&assetTypes=stock&includeCash=false")).statusCode, 200);
  assert.equal(listRecords(db, "instruments").find(i => i.id === id)!.exposure, "equity");
});

test("CSV exposure defaults, conflicts and invalid combinations follow metadata rules", t => {
  const db = openDatabase(":memory:"); t.after(() => db.close());
  const source = { kind: "instruments" as const, csv: "name,asset_type,quotation,isin,exposure\nCash ETF,etf,per-unit,IE001,money-market\nStock,stock,per-unit,STOCK1,\nGovernment bond,bond,percentage,BOND1,government-bonds" };
  const p = previewImport(db, source);
  assert.equal(p.canSave, true);
  assert.equal(commitImport(db, { ...source, reviewToken: p.reviewToken, importId: randomUUID() }).created, 3);
  assert.equal(listRecords(db, "instruments").find(i => i.name === "Stock")!.exposure, "equity");
  assert.equal(previewImport(db, { kind: "instruments", csv: "name,asset_type,quotation,isin\nCash ETF,etf,per-unit,IE001" }).skipped, 1);
  assert.equal(listRecords(db, "instruments").find(i => i.name === "Cash ETF")!.exposure, "money-market");
  const conflict = previewImport(db, { kind: "instruments", csv: "name,asset_type,quotation,isin,exposure\nCash ETF,etf,per-unit,IE001,equity" });
  assert.equal(conflict.canSave, false);
  const invalid = previewImport(db, { kind: "instruments", csv: "name,asset_type,quotation,exposure\nBad stock,stock,per-unit,money-market" });
  assert.ok(invalid.errors.some(e => e.row === 1 && e.field === "exposure"));
  assert.equal(createMetadata(db, "instruments", { name: "Legacy API ETF", assetType: "etf", quotation: "per-unit" }).exposure, "unspecified");
});

test("instrument migration preserves linked history, identifiers and constraints", () => {
  const db = new Database(":memory:");
  try {
    db.pragma("foreign_keys = ON");
    for (const file of ["001-initial.sql", "002-transaction-references.sql", "003-import-receipts.sql", "004-account-cash.sql"])
      db.exec(readFileSync(new URL(import.meta.resolve(`@financial-life/data/migrations/${file}`)), "utf8"));
    db.pragma("user_version = 4");
    db.exec(`INSERT INTO accounts(id,name,institution,kind) VALUES('a','Broker','Bank','broker');
      INSERT INTO instruments(id,name,isin,asset_type,quotation) VALUES('i','ETF','IE001','etf','per-unit');
      INSERT INTO transactions(id,account_id,instrument_id,date,within_day_order,action,quantity,quote,fee,transaction_ref) VALUES('t','a','i','2026-01-01',1,'buy','10.00','5.7000','0','ref');
      INSERT INTO prices VALUES('i','2026-01-01','8.000');`);
    migrate(db); migrate(db);
    assert.equal(listRecords(db, "instruments")[0].defaultBrokerId, null);
    assert.deepEqual(db.prepare("SELECT id, name, isin, asset_type, quotation, exposure FROM instruments").get(), { id: "i", name: "ETF", isin: "IE001", asset_type: "etf", quotation: "per-unit", exposure: "unspecified" });
    assert.deepEqual(db.prepare("SELECT instrument_id, quantity, quote, transaction_ref FROM transactions").get(), { instrument_id: "i", quantity: "10.00", quote: "5.7000", transaction_ref: "ref" });
    assert.deepEqual(db.prepare("SELECT * FROM prices").get(), { instrument_id: "i", date: "2026-01-01", quote: "8.000" });
    assert.deepEqual(db.pragma("foreign_key_check"), []);
    db.exec("INSERT INTO instruments(id,name,asset_type,quotation,exposure) VALUES('s','Stock','stock','per-unit','equity')");
    assert.throws(() => db.exec("UPDATE instruments SET exposure='money-market' WHERE id='s'"));
    assert.throws(() => db.exec("UPDATE instruments SET asset_type='unknown' WHERE id='s'"));
    assert.throws(() => db.exec("DELETE FROM instruments WHERE id='i'"));
  } finally { db.close(); }
});
