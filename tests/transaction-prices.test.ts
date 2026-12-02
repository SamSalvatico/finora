import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { openDatabase } from "@financial-life/data/node/db";
import { createAuthenticatedApi } from "./helpers/authenticated-api.ts";
import { listRecords, saveBatch } from "@financial-life/data/node/records";
import { previewImport, commitImport } from "@financial-life/data/node/imports";
import { seedImportDatabase } from "./fixtures/imports.ts";

test("manual and batch transaction inserts save their quoted price without fees or settlement adjustments", async t => {
  const db = openDatabase(":memory:"), {app, inject} = await createAuthenticatedApi({ db });
  t.after(async () => { await app.close(); db.close(); });
  const { account, instrument } = seedImportDatabase(db);
  db.prepare("UPDATE instruments SET quotation='percentage' WHERE id=?").run(instrument.id);
  for (const [index, url] of ["/api/transactions", "/api/batches"].entries()) {
    const row = { accountId: account.id, instrumentId: instrument.id, date: `2024-01-0${index + 1}`, action: "buy", quantity: "1000", quote: "98.5000", fee: "7", actualTotal: "999" };
    if (index) {
      const preview = await inject({ method: "POST", url: "/api/batches/preview", headers: { host: "localhost" }, payload: { kind: "transactions", rows: [row] } });
      assert.equal(preview.statusCode, 200);
      assert.equal(listRecords(db, "prices").length, 1);
    }
    const saved = await inject({ method: "POST", url, headers: { host: "localhost" }, payload: index ? { kind: "transactions", rows: [row] } : row });
    assert.equal(saved.statusCode, 201);
    assert.deepEqual(listRecords(db, "prices")[index], { instrumentId: instrument.id, date: row.date, quote: "98.5000" });
  }
  assert.equal(listRecords(db, "cash").length, 0);
});

test("CSV transaction imports create prices only on commit and retries keep one observation", t => {
  const db = openDatabase(":memory:"); t.after(() => db.close());
  const { instrument } = seedImportDatabase(db);
  const source = { kind: "transactions" as const, csv: "date,account,instrument,action,quantity,quote,transaction_ref\n2024-01-01,Broker,ETF,buy,10,5.7000,buy\n2024-02-01,Broker,ETF,sell,2,6.2500,sell" };
  const preview = previewImport(db, source);
  assert.equal(preview.canSave, true); assert.equal(listRecords(db, "prices").length, 0);
  const request = { ...source, reviewToken: preview.reviewToken, importId: randomUUID() };
  assert.equal(commitImport(db, request).created, 2);
  commitImport(db, request);
  const repeated = previewImport(db, source);
  assert.equal(commitImport(db, { ...source, reviewToken: repeated.reviewToken, importId: randomUUID() }).skipped, 2);
  assert.deepEqual(listRecords(db, "prices"), [
    { instrumentId: instrument.id, date: "2024-01-01", quote: "5.7000" },
    { instrumentId: instrument.id, date: "2024-02-01", quote: "6.2500" },
  ]);
});

test("existing daily prices and the first same-day transaction quote are preserved", t => {
  const db = openDatabase(":memory:"); t.after(() => db.close());
  const { account, instrument } = seedImportDatabase(db);
  saveBatch(db, { kind: "prices", rows: [{ instrumentId: instrument.id, date: "2024-01-02", quote: "12.00" }] });
  const base = { accountId: account.id, instrumentId: instrument.id, quantity: "1", fee: "0", actualTotal: null };
  saveBatch(db, { kind: "transactions", rows: [
    { ...base, date: "2024-01-01", action: "buy", quote: "5.00" },
    { ...base, date: "2024-01-01", action: "sell", quote: "6" },
    { ...base, date: "2024-01-02", action: "buy", quote: "7" },
    { ...base, date: "2024-01-03", action: "redemption", quote: "0" },
  ] });
  assert.deepEqual(listRecords(db, "prices").map(p => [p.date, p.quote]), [["2024-01-01", "5.00"], ["2024-01-02", "12.00"], ["2024-01-03", "0"]]);
  saveBatch(db, { kind: "transactions", rows: [{ ...base, date: "2024-01-01", action: "buy", quote: "8" }] });
  assert.equal(listRecords(db, "prices")[0].quote, "5.00");
});

test("a failed price insertion rolls back the whole transaction batch and CSV receipt", t => {
  for (const csv of [false, true]) {
    const db = openDatabase(":memory:"); t.after(() => db.close());
    const { account, instrument } = seedImportDatabase(db);
    db.exec("CREATE TRIGGER reject_price BEFORE INSERT ON prices WHEN NEW.date='2024-01-02' BEGIN SELECT RAISE(ABORT, 'reject price'); END");
    if (csv) {
      const source = { kind: "transactions" as const, csv: "date,account,instrument,action,quantity,quote\n2024-01-01,Broker,ETF,buy,1,2\n2024-01-02,Broker,ETF,buy,1,3" };
      assert.throws(() => commitImport(db, { ...source, reviewToken: previewImport(db, source).reviewToken, importId: randomUUID() }));
    } else {
      assert.throws(() => saveBatch(db, { kind: "transactions", rows: ["2024-01-01", "2024-01-02"].map(date => ({ accountId: account.id, instrumentId: instrument.id, date, action: "buy", quantity: "1", quote: "2", fee: "0", actualTotal: null })) }));
    }
    assert.deepEqual(listRecords(db, "transactions"), []);
    assert.deepEqual(listRecords(db, "prices"), []);
    assert.equal((db.prepare("SELECT count(*) AS n FROM import_receipts").get() as any).n, 0);
  }
});
