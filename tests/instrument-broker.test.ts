import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "@financial-life/data/node/db";
import { createAuthenticatedApi } from "./helpers/authenticated-api.ts";
import { createMetadata, listRecords } from "@financial-life/data/node/records";
import { randomUUID } from "node:crypto";
import { previewImport, commitImport } from "@financial-life/data/node/imports";

test("instrument CSV assigns default brokers by name or ID and preserves blank assignments", t => {
  const db = openDatabase(":memory:"); t.after(() => db.close());
  const broker = createMetadata(db, "accounts", { name: "Main broker", institution: "Bank", kind: "broker" });
  const source = { kind: "instruments" as const, csv: `name,asset_type,quotation,default_broker\nBy name,etf,per-unit,  MAIN BROKER  \nBy ID,fund,per-unit,${broker.id}\nUnassigned,stock,per-unit,` };
  const preview = previewImport(db, source);
  assert.equal(preview.canSave, true);
  assert.deepEqual(preview.rows[1].resolved?.account, { id: broker.id, name: "Main broker" });
  assert.equal(listRecords(db, "instruments").length, 0);
  assert.equal(commitImport(db, { ...source, reviewToken: preview.reviewToken, importId: randomUUID() }).created, 3);
  assert.deepEqual(listRecords(db, "instruments").map(i => [i.name, i.defaultBrokerId]), [["By ID", broker.id], ["By name", broker.id], ["Unassigned", null]]);
  for (const csv of [source.csv, "name,asset_type,quotation,default_broker\nBy name,etf,per-unit,", "name,asset_type,quotation\nBy name,etf,per-unit"]) {
    const p = previewImport(db, { kind: "instruments", csv });
    assert.equal(p.canSave, true); assert.equal(p.created, 0);
    assert.deepEqual(p.rows[0].resolved?.account, { id: broker.id, name: "Main broker" });
    commitImport(db, { kind: "instruments", csv, reviewToken: p.reviewToken, importId: randomUUID() });
  }
  assert.equal(listRecords(db, "instruments").find(i => i.name === "By name")!.defaultBrokerId, broker.id);
});

test("instrument CSV rejects unknown, bank and ambiguous broker references by row", t => {
  const db = openDatabase(":memory:"); t.after(() => db.close());
  const bank = createMetadata(db, "accounts", { name: "Bank", institution: "Bank", kind: "bank" });
  const broker = createMetadata(db, "accounts", { name: "Broker", institution: "Bank", kind: "broker" });
  createMetadata(db, "accounts", { name: broker.id, institution: "Bank", kind: "broker" });
  for (const reference of ["missing", bank.name, bank.id, broker.id]) {
    const source = { kind: "instruments" as const, csv: `name,asset_type,quotation,default_broker\nInvalid,etf,per-unit,${reference}` };
    const p = previewImport(db, source);
    assert.equal(p.canSave, false);
    assert.equal(p.rows[0].disposition, "error");
    assert.ok(p.errors.some(e => e.row === 1 && e.field === "default_broker"));
    assert.throws(() => commitImport(db, { ...source, reviewToken: p.reviewToken, importId: randomUUID() }));
  }
  assert.equal(listRecords(db, "instruments").length, 0);
});

test("instrument CSV never overwrites conflicting default brokers", t => {
  const db = openDatabase(":memory:"); t.after(() => db.close());
  const first = createMetadata(db, "accounts", { name: "First", institution: "Bank", kind: "broker" });
  createMetadata(db, "accounts", { name: "Second", institution: "Bank", kind: "broker" });
  createMetadata(db, "instruments", { name: "Existing", assetType: "etf", quotation: "per-unit", defaultBrokerId: first.id });
  const header = "name,asset_type,quotation,default_broker\n";
  for (const csv of [header + "Existing,etf,per-unit,Second", header + "New,etf,per-unit,First\nNew,etf,per-unit,Second"]) {
    const source = { kind: "instruments" as const, csv }, p = previewImport(db, source);
    assert.equal(p.canSave, false);
    assert.ok(p.errors.some(e => e.field === "default_broker"));
    assert.throws(() => commitImport(db, { ...source, reviewToken: p.reviewToken, importId: randomUUID() }));
  }
  assert.equal(listRecords(db, "instruments").length, 1);
  assert.equal(listRecords(db, "instruments")[0].defaultBrokerId, first.id);
});

test("instrument default brokers persist across reopening", t => {
  const directory = mkdtempSync(join(tmpdir(), "instrument-broker-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, "history.sqlite");
  let db = openDatabase(path);
  try {
    const broker = createMetadata(db, "accounts", { name: "Broker", institution: "Bank", kind: "broker" });
    createMetadata(db, "instruments", { name: "ETF", assetType: "etf", quotation: "per-unit", defaultBrokerId: broker.id });
    db.close();
    db = openDatabase(path);
    assert.equal(listRecords(db, "instruments")[0].defaultBrokerId, broker.id);
  } finally { db.close(); }
});

test("API saves, changes and clears default brokers without restricting transactions", async t => {
  const db = openDatabase(":memory:"), {app, inject} = await createAuthenticatedApi({ db });
  t.after(async () => { await app.close(); db.close(); });
  const call = (method: "POST" | "PATCH" | "DELETE", url: string, payload?: object) => inject({ method, url, headers: { host: "localhost" }, payload });
  const broker = createMetadata(db, "accounts", { name: "Broker", institution: "Bank", kind: "broker" });
  const other = createMetadata(db, "accounts", { name: "Other", institution: "Bank", kind: "broker" });
  const created = await call("POST", "/api/instruments", { name: "ETF", assetType: "etf", quotation: "per-unit", defaultBrokerId: broker.id });
  assert.equal(created.statusCode, 201);
  assert.equal(created.json().defaultBrokerId, broker.id);
  const url = `/api/instruments/${created.json().id}`;
  assert.equal((await call("PATCH", url, { name: "Renamed" })).json().defaultBrokerId, broker.id);
  const transaction = await call("POST", "/api/transactions", { date: "2026-01-01", accountId: other.id, instrumentId: created.json().id, action: "buy", quantity: "2", quote: "3", fee: "0" });
  assert.equal(transaction.statusCode, 201);
  assert.equal((await call("PATCH", url, { defaultBrokerId: other.id })).json().defaultBrokerId, other.id);
  assert.equal(listRecords(db, "transactions")[0].accountId, other.id);
  assert.equal((await call("PATCH", url, { defaultBrokerId: null })).json().defaultBrokerId, null);
  await call("PATCH", url, { defaultBrokerId: broker.id });
  assert.equal((await call("DELETE", `/api/accounts/${broker.id}`)).statusCode, 204);
  assert.equal(listRecords(db, "instruments")[0].defaultBrokerId, null);
  const unassigned = await call("POST", "/api/instruments", { name: "Unassigned", assetType: "fund", quotation: "per-unit" });
  assert.equal(unassigned.json().defaultBrokerId, null);
});

test("default brokers must exist and remain broker accounts", async t => {
  const db = openDatabase(":memory:"), {app, inject} = await createAuthenticatedApi({ db });
  t.after(async () => { await app.close(); db.close(); });
  const bank = createMetadata(db, "accounts", { name: "Bank", institution: "Bank", kind: "bank" });
  const broker = createMetadata(db, "accounts", { name: "Broker", institution: "Bank", kind: "broker" });
  const instrument = createMetadata(db, "instruments", { name: "ETF", assetType: "etf", quotation: "per-unit" });
  for (const defaultBrokerId of ["missing", bank.id, "", 7]) {
    for (const method of ["POST", "PATCH"] as const) {
      const response = await inject({ method, url: "/api/instruments" + (method === "PATCH" ? `/${instrument.id}` : ""), headers: { host: "localhost" }, payload: { name: "Invalid", assetType: "etf", quotation: "per-unit", defaultBrokerId } });
      assert.ok(response.statusCode >= 400 && response.statusCode < 500);
      assert.ok(response.json().errors.some((e: any) => e.field === "defaultBrokerId"));
    }
  }
  await inject({ method: "PATCH", url: `/api/instruments/${instrument.id}`, headers: { host: "localhost" }, payload: { defaultBrokerId: broker.id } });
  const changedKind = await inject({ method: "PATCH", url: `/api/accounts/${broker.id}`, headers: { host: "localhost" }, payload: { kind: "bank" } });
  assert.equal(changedKind.statusCode, 409);
  assert.equal(listRecords(db, "accounts").find(a => a.id === broker.id)!.kind, "broker");
});
