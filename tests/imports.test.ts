import { test } from "node:test";
import assert from "node:assert/strict";
import { openDatabase } from "@financial-life/data/node/db";
import { listRecords, saveBatch } from "@financial-life/data/node/records";
import { previewImport } from "@financial-life/data/node/imports";
import { seedImportDatabase } from "./fixtures/imports.ts";

test("cash preview is read-only and normalizes a new row", t => {
  const db = openDatabase(":memory:"); t.after(() => db.close()); seedImportDatabase(db);
  const source = { kind: "cash" as const, csv: "date,account,balance\n2024-01-01,Broker,1.00" };
  const p = previewImport(db, source);
  assert.equal(p.canSave, true); assert.equal(p.created, 1); assert.equal(p.rows[0].disposition, "create");
  assert.equal(listRecords(db, "cash").length, 0); assert.equal(previewImport(db, source).reviewToken, p.reviewToken);
});

test("metadata matches without updating and detects conflicts", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); const { instrument } = seedImportDatabase(db);
 const p = previewImport(db, { kind: "instruments", csv: "name,asset_type,quotation,isin\nETF,etf,per-unit,ie001" });
 assert.equal(p.rows[0].disposition, "skip");
 assert.equal(previewImport(db, { kind: "instruments", csv: `name,asset_type,quotation,id,isin\nETF,etf,per-unit,${instrument.id},OTHER` }).canSave, false);
 assert.equal(previewImport(db, { kind: "accounts", csv: "name,institution,kind\nNew,Bank,broker\nNew,Bank,broker" }).skipped, 1);
});

test("same key observations skip equal values and reject conflicts", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); const { account } = seedImportDatabase(db);
 saveBatch(db, { kind: "cash", rows: [{ date: "2024-01-01", accountId: account.id, balance: "1" }] });
 assert.equal(previewImport(db, { kind: "cash", csv: "date,account,balance\n2024-01-01,Broker,1.00" }).skipped, 1);
 assert.equal(previewImport(db, { kind: "cash", csv: "date,account,balance\n2024-01-01,Broker,2" }).canSave, false);
});

test("reference-free financial matches require stable explicit decisions", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); const { account, instrument } = seedImportDatabase(db);
 saveBatch(db, { kind: "transactions", rows: [{ date: "2024-01-01", accountId: account.id, instrumentId: instrument.id, action: "buy", quantity: "1", quote: "2", fee: "0", actualTotal: null, note: "old" }] });
 const source = { kind: "transactions" as const, csv: "date,account,instrument,action,quantity,quote,note\n2024-01-01,Broker,ETF,buy,1,2,new" };
 const p = previewImport(db, source); const key = p.rows[0].duplicateKey!;
 assert.equal(p.canSave, false); assert.ok(key);
 const keep = previewImport(db, { ...source, choices: { [key]: "keep" } });
 const skip = previewImport(db, { ...source, choices: { [key]: "skip" } });
 assert.equal(keep.created, 1); assert.equal(skip.skipped, 1); assert.equal(keep.rows[0].duplicateKey, skip.rows[0].duplicateKey);
});

test("record references reject cross-namespace ambiguity and unknown references", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); const { account } = seedImportDatabase(db);
 db.prepare("INSERT INTO accounts(id,name,institution,kind) VALUES(?,?,?,?)").run("other", account.id, "Bank", "broker");
 const p = previewImport(db, { kind: "cash", csv: `date,account,balance\n2024-01-01,${account.id},1` });
 assert.equal(p.canSave, false);
 assert.equal(previewImport(db, { kind: "cash", csv: "date,account,balance\n2024-01-01,missing,1" }).canSave, false);
});

test("transaction references distinguish identities and conflict on changed note or actual total", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); const { account, instrument } = seedImportDatabase(db);
 saveBatch(db, { kind: "transactions", rows: [{ date: "2024-01-01", accountId: account.id, instrumentId: instrument.id, action: "buy", quantity: "1", quote: "2", fee: "0", actualTotal: null, note: "old\nnote", transactionRef: "r1" }] });
 const header = "date,account,instrument,action,quantity,quote,note,transaction_ref,actual_total\n";
 assert.equal(previewImport(db, { kind: "transactions", csv: header + '2024-01-01,Broker,ETF,buy,1.0,2,"old\nnote",r1,' }).skipped, 1);
 assert.equal(previewImport(db, { kind: "transactions", csv: header + '2024-01-01,Broker,ETF,buy,1,2,"new\nnote",r1,' }).canSave, false);
 assert.equal(previewImport(db, { kind: "transactions", csv: header + '2024-01-01,Broker,ETF,buy,1,2,"old\nnote",r1,2' }).canSave, false);
 assert.equal(previewImport(db, { kind: "transactions", csv: header + '2024-01-01,Broker,ETF,buy,1,2,"old\nnote",r2,' }).created, 1);
});

test("review token changes when an affected holding history changes", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); const { account, instrument } = seedImportDatabase(db);
 const result = saveBatch(db, { kind: "transactions", rows: [{ date: "2024-01-01", accountId: account.id, instrumentId: instrument.id, action: "buy", quantity: "10", quote: "2", fee: "0", actualTotal: null }] });
 const source = { kind: "transactions" as const, csv: "date,account,instrument,action,quantity,quote\n2024-02-01,Broker,ETF,sell,1,3" };
 const before = previewImport(db, source); assert.equal(before.canSave, true);
 db.prepare("UPDATE transactions SET quote='2.5' WHERE id=?").run((result.records[0] as any).id);
 const after = previewImport(db, source); assert.equal(after.canSave, true); assert.notEqual(after.reviewToken, before.reviewToken);
});

test("new ISIN can create a distinct instrument with an existing name", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); seedImportDatabase(db);
 const p = previewImport(db, { kind: "instruments", csv: "name,asset_type,quotation,isin\nETF,bond,percentage,NEW-ISIN" });
 assert.equal(p.canSave, true); assert.equal(p.created, 1);
});

test("prices compare numerically and duplicate choices cannot hide invalid rows", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); const { instrument } = seedImportDatabase(db);
 saveBatch(db, { kind: "prices", rows: [{ instrumentId: instrument.id, date: "2024-01-01", quote: "2" }] });
 assert.equal(previewImport(db, { kind: "prices", csv: "date,instrument,quote\n2024-01-01,ie001,2.00" }).skipped, 1);
 assert.equal(previewImport(db, { kind: "prices", csv: "date,instrument,quote\n2024-01-01,ie001,3" }).canSave, false);
 assert.equal(previewImport(db, { kind: "cash", csv: "date,account,balance\n2024-01-01,Unknown,nope", choices: { arbitrary: "skip" } }).canSave, false);
});

test("same-file duplicate references skip identical contents and reject conflicts", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); seedImportDatabase(db);
 const header = "date,account,instrument,action,quantity,quote,transaction_ref\n";
 const row = "2024-01-01,Broker,ETF,buy,1,2,r1";
 const equal = previewImport(db, { kind: "transactions", csv: header + row + "\n" + row });
 assert.equal(equal.created, 1); assert.equal(equal.skipped, 1); assert.equal(equal.canSave, true);
 assert.equal(previewImport(db, { kind: "transactions", csv: header + row + "\n2024-01-01,Broker,ETF,buy,1,3,r1" }).canSave, false);
});

test("retroactive disposal cannot invalidate an existing later sale", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); const { account, instrument } = seedImportDatabase(db);
 const base = { accountId: account.id, instrumentId: instrument.id, quote: "1", fee: "0", actualTotal: null };
 saveBatch(db, { kind: "transactions", rows: [{ ...base, date: "2024-01-01", action: "buy", quantity: "10" }, { ...base, date: "2024-03-01", action: "sell", quantity: "8" }] });
 const p = previewImport(db, { kind: "transactions", csv: "date,account,instrument,action,quantity,quote\n2024-02-01,Broker,ETF,sell,3,1" });
 assert.equal(p.canSave, false); assert.ok(p.errors.length);
});

test("duplicate decisions revalidate history and remain stable across choices", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); const { account, instrument } = seedImportDatabase(db);
 saveBatch(db, { kind: "transactions", rows: [{ accountId: account.id, instrumentId: instrument.id, date: "2024-01-01", action: "buy", quantity: "1", quote: "2", fee: "0", actualTotal: null }] });
 const source = { kind: "transactions" as const, csv: "date,account,instrument,action,quantity,quote\n2024-01-01,Broker,ETF,buy,1,2\n2024-02-01,Broker,ETF,sell,2,3" };
 const p = previewImport(db, source); const key = p.rows[0].duplicateKey!;
 const keep = previewImport(db, { ...source, choices: { [key]: "keep" } });
 const skip = previewImport(db, { ...source, choices: { [key]: "skip" } });
 assert.equal(keep.canSave, true); assert.equal(skip.canSave, false); assert.equal(keep.rows[0].duplicateKey, skip.rows[0].duplicateKey);
});

test("existing metadata optional blanks preserve stored values", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); const { account } = seedImportDatabase(db);
 db.prepare("UPDATE accounts SET tracking_start=? WHERE id=?").run("2020-01-01", account.id);
 const p = previewImport(db, { kind: "accounts", csv: "name,institution,kind,tracking_start\nBroker,Bank,broker," });
 assert.equal(p.canSave, true); assert.equal(p.skipped, 1);
});

test("percentage trade previews replay holdings without adding observations", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); const { account, instrument } = seedImportDatabase(db);
 db.prepare("UPDATE instruments SET quotation='percentage' WHERE id=?").run(instrument.id);
 saveBatch(db, { kind: "transactions", rows: [{ accountId: account.id, instrumentId: instrument.id, date: "2024-01-01", action: "buy", quantity: "10000", quote: "98.5", fee: "7", actualTotal: "9857" }] });
 const p = previewImport(db, { kind: "transactions", csv: "date,account,instrument,action,quantity,quote,actual_total\n2024-01-01,Broker,ETF,sell,5000,99,4950\n2024-01-01,Broker,ETF,redemption,5000,100,5000" });
 assert.equal(p.canSave, true); assert.equal(p.created, 2);
 assert.equal(listRecords(db, "cash").length, 0);
 assert.deepEqual(listRecords(db, "prices"), [{ instrumentId: instrument.id, date: "2024-01-01", quote: "98.5" }]);
});

test("invalid or obsolete duplicate decisions cannot omit arbitrary rows", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); seedImportDatabase(db);
 const p = previewImport(db, { kind: "cash", csv: "date,account,balance\n2024-01-01,Broker,1", choices: { obsolete: "skip" } });
 assert.equal(p.canSave, false); assert.equal(p.rows[0].disposition, "create");
});

test("reference errors identify the account or instrument CSV column", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); const { account, instrument } = seedImportDatabase(db);
 db.prepare("INSERT INTO accounts(id,name,institution,kind) VALUES(?,?,?,?)").run("other-account", account.id, "Bank", "broker");
 db.prepare("INSERT INTO instruments(id,name,asset_type,quotation) VALUES(?,?,?,?)").run("other-instrument", instrument.id, "etf", "per-unit");
 const header = "date,account,instrument,action,quantity,quote\n";
 for (const [accountRef, instrumentRef, field, message] of [
  ["missing", "ETF", "account", "Unknown reference"],
  [account.id, "ETF", "account", "Reference is ambiguous"],
  ["Broker", "missing", "instrument", "Unknown reference"],
  ["Broker", instrument.id, "instrument", "Reference is ambiguous"],
 ]) {
  const p = previewImport(db, { kind: "transactions", csv: header + `2024-01-01,${accountRef},${instrumentRef},buy,1,2` });
  assert.equal(p.canSave, false); assert.equal(p.rows[0].disposition, "error");
  assert.ok(p.errors.some(e => e.row === 1 && e.field === field && e.message.includes(message)));
 }
});

test("wrong-width records remain visible in preview and prevent saving", t => {
 const db = openDatabase(":memory:"); t.after(() => db.close()); seedImportDatabase(db);
 const p = previewImport(db, { kind: "cash", csv: "date,account,balance\n2024-01-01,Broker\n2024-01-02,Broker,2,extra\n2024-01-03,Broker,3" });
 assert.equal(p.canSave, false);
 assert.deepEqual(p.rows.map(r => [r.row, r.disposition]), [[1, "error"], [2, "error"], [3, "create"]]);
 assert.equal(p.rows[0].values.account, "Broker");
 assert.ok(Object.values(p.rows[1].values).includes("extra"));
 assert.deepEqual(p.errors.filter(e => e.message === "Incorrect number of fields").map(e => e.row), [1, 2]);
});
