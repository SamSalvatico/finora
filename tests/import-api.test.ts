import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "@financial-life/data/node/db";
import { createAuthenticatedApi } from "./helpers/authenticated-api.ts";
import { listRecords, saveBatch } from "@financial-life/data/node/records";
import { previewImport, commitImport } from "@financial-life/data/node/imports";
import { seedImportDatabase } from "./fixtures/imports.ts";

test("save receipt replays after reopen for reference-free transactions", () => {
 const dir = mkdtempSync(join(tmpdir(), "import-retry-"));
 try {
  let db = openDatabase(join(dir, "db.sqlite")); seedImportDatabase(db);
  const source = { kind: "transactions" as const, csv: "date,account,instrument,action,quantity,quote\n2024-01-01,Broker,ETF,buy,1,2" };
  const request = { ...source, reviewToken: previewImport(db, source).reviewToken, importId: randomUUID() };
  const first = commitImport(db, request); db.close(); db = openDatabase(join(dir, "db.sqlite"));
  assert.deepEqual(commitImport(db, request), first); assert.equal(listRecords(db, "transactions").length, 1);
  assert.equal((db.prepare("SELECT count(*) AS n FROM import_receipts").get() as any).n, 1);
  assert.throws(() => commitImport(db, { ...request, csv: request.csv + "\n" }), (e: any) => e.code === "import_identity_conflict");
  db.close();
 } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("stale preview and failed insertion cause no writes or receipts", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); const { account, instrument } = seedImportDatabase(db);
 saveBatch(db, { kind: "transactions", rows: [{ accountId: account.id, instrumentId: instrument.id, date: "2024-01-01", action: "buy", quantity: "10", quote: "2", fee: "0", actualTotal: null }] });
 const source = { kind: "transactions" as const, csv: "date,account,instrument,action,quantity,quote\n2024-02-01,Broker,ETF,sell,1,3" };
 const request = { ...source, reviewToken: previewImport(db, source).reviewToken, importId: randomUUID() };
 db.exec("UPDATE transactions SET quote='2.5'");
 assert.throws(() => commitImport(db, request), (e: any) => e.code === "review_required");
 assert.equal(listRecords(db, "transactions").length, 1);
 const cash = { kind: "cash" as const, csv: "date,account,balance\n2024-01-01,Broker,1\n2024-01-02,Broker,2" };
 const c = { ...cash, reviewToken: previewImport(db, cash).reviewToken, importId: randomUUID() };
 db.exec("CREATE TRIGGER reject_second BEFORE INSERT ON cash_snapshots WHEN NEW.date='2024-01-02' BEGIN SELECT RAISE(ABORT, 'reject'); END;");
 assert.throws(() => commitImport(db, c)); assert.equal(listRecords(db, "cash").length, 0);
 assert.equal((db.prepare("SELECT count(*) AS n FROM import_receipts").get() as any).n, 0);
});

test("import routes enforce request schemas and local write protections", async t => {
 const db = openDatabase(":memory:"); const {app, inject} = await createAuthenticatedApi({ db }); t.after(async () => { await app.close(); db.close(); }); seedImportDatabase(db);
 const source = { kind: "cash", csv: "date,account,balance\n2024-01-01,Broker,1" };
 const call = (url: string, payload: any, headers: any = {}) => inject({ method: "POST", url, payload, headers: { host: "localhost", ...headers } });
 const preview = await call("/api/imports/preview", source); assert.equal(preview.statusCode, 200);
 const request = { ...source, reviewToken: preview.json().reviewToken, importId: randomUUID() };
 assert.equal((await call("/api/imports", request)).statusCode, 201);
 assert.equal((await call("/api/imports", request)).statusCode, 201);
 assert.equal((await call("/api/imports/preview", { ...source, choices: { x: "invalid" } })).statusCode, 400);
 assert.equal((await call("/api/imports/preview", source, { host: "evil.example" })).statusCode, 403);
 assert.equal((await call("/api/imports/preview", "bad", { "content-type": "text/plain" })).statusCode, 415);
});

test("all five import kinds commit and repeated identified records skip", async t => {
 const db = openDatabase(":memory:"); const {app, inject} = await createAuthenticatedApi({ db }); t.after(async () => { await app.close(); db.close(); });
 const sources = [
  { kind: "accounts", csv: "name,institution,kind\nBroker,Bank,broker" },
  { kind: "instruments", csv: "name,asset_type,quotation,isin\nETF,etf,per-unit,IE001" },
  { kind: "transactions", csv: "date,account,instrument,action,quantity,quote,transaction_ref\n2024-01-01,Broker,ETF,buy,1,2,ref" },
  { kind: "cash", csv: "date,account,balance\n2024-01-01,Broker,5" },
  { kind: "prices", csv: "date,instrument,quote\n2024-01-02,ETF,4" },
 ];
 for (const source of sources) {
  const p = await inject({ method: "POST", url: "/api/imports/preview", payload: source, headers: { host: "localhost" } });
  assert.equal(p.statusCode, 200); assert.equal(p.json().canSave, true, source.kind);
  const result = await inject({ method: "POST", url: "/api/imports", payload: { ...source, reviewToken: p.json().reviewToken, importId: randomUUID() }, headers: { host: "localhost" } });
  assert.equal(result.statusCode, 201, source.kind); assert.equal(result.json().created, 1);
  const repeated = previewImport(db, source as any); assert.equal(repeated.canSave, true); assert.equal(repeated.skipped, 1);
  const skipped = commitImport(db, { ...source as any, reviewToken: repeated.reviewToken, importId: randomUUID() }); assert.equal(skipped.created, 0); assert.equal(skipped.skipped, 1);
 }
});

test("invalid request shapes and oversized input are rejected", async t => {
 const db = openDatabase(":memory:"); const {app, inject} = await createAuthenticatedApi({ db }); t.after(async () => { await app.close(); db.close(); });
 const call = (payload: any, headers: any = {}) => inject({ method: "POST", url: "/api/imports/preview", payload, headers: { host: "localhost", ...headers } });
 for (const body of [{ kind: "bad", csv: "x" }, { kind: "cash", csv: 5 }, { kind: "cash", csv: "x", extra: 1 }, { kind: "cash", csv: "x", choices: Object.fromEntries(Array.from({ length: 301 }, (_, i) => [String(i), "skip"])) }]) assert.equal((await call(body)).statusCode, 400);
 assert.equal((await call({ kind: "cash", csv: "x" }, { origin: "https://evil.example" })).statusCode, 403);
 assert.equal((await call({ kind: "cash", csv: "x".repeat(2_000_000) })).statusCode, 413);
});

test("instrument import saves the reviewed tax choice only for new instruments", async t => {
 const db = openDatabase(":memory:");
 const { app, inject } = await createAuthenticatedApi({ db });
 t.after(async () => { await app.close(); db.close(); });
 const { instrument } = seedImportDatabase(db);
 const source = { kind: "instruments", csv: "name,asset_type,quotation\nETF,etf,per-unit\nImported note,etn,per-unit", instrumentTaxMode: "manual" };
 const post = (url: string, payload: object) => inject({ method: "POST", url, payload, headers: { host: "localhost" } });
 const preview = await post("/api/imports/preview", source);
 assert.equal(preview.statusCode, 200);
 assert.equal(preview.json().canSave, true);
 assert.equal(preview.json().instrumentTaxMode, "manual");
 const review = { ...source, importId: randomUUID(), reviewToken: preview.json().reviewToken };
 assert.equal((await post("/api/imports", { ...review, instrumentTaxMode: "default" })).statusCode, 409);
 assert.equal((await post("/api/imports", review)).statusCode, 201);
 assert.equal((await post("/api/imports", review)).statusCode, 201);
 assert.equal((await post("/api/imports", { ...review, instrumentTaxMode: "default" })).statusCode, 409);
 const rows = (await inject("/api/instruments")).json();
 assert.equal(rows.find((row: any) => row.id === instrument.id).taxHistory?.some((setting: any) => setting.mode === "manual") ?? false, false);
 assert.deepEqual(rows.find((row: any) => row.name === "Imported note").taxHistory.map((setting: any) => [setting.mode, setting.manualRate]), [["manual", null]]);
});
