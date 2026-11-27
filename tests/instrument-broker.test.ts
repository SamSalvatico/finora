import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "../server/db.ts";
import { buildApp } from "../server/app.ts";
import { createMetadata, listRecords } from "../server/records.ts";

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
  const db = openDatabase(":memory:"), app = buildApp({ db });
  t.after(async () => { await app.close(); db.close(); });
  const call = (method: "POST" | "PATCH" | "DELETE", url: string, payload?: object) => app.inject({ method, url, headers: { host: "localhost" }, payload });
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
  const db = openDatabase(":memory:"), app = buildApp({ db });
  t.after(async () => { await app.close(); db.close(); });
  const bank = createMetadata(db, "accounts", { name: "Bank", institution: "Bank", kind: "bank" });
  const broker = createMetadata(db, "accounts", { name: "Broker", institution: "Bank", kind: "broker" });
  const instrument = createMetadata(db, "instruments", { name: "ETF", assetType: "etf", quotation: "per-unit" });
  for (const defaultBrokerId of ["missing", bank.id, "", 7]) {
    for (const method of ["POST", "PATCH"] as const) {
      const response = await app.inject({ method, url: "/api/instruments" + (method === "PATCH" ? `/${instrument.id}` : ""), headers: { host: "localhost" }, payload: { name: "Invalid", assetType: "etf", quotation: "per-unit", defaultBrokerId } });
      assert.ok(response.statusCode >= 400 && response.statusCode < 500);
      assert.ok(response.json().errors.some((e: any) => e.field === "defaultBrokerId"));
    }
  }
  await app.inject({ method: "PATCH", url: `/api/instruments/${instrument.id}`, headers: { host: "localhost" }, payload: { defaultBrokerId: broker.id } });
  const changedKind = await app.inject({ method: "PATCH", url: `/api/accounts/${broker.id}`, headers: { host: "localhost" }, payload: { kind: "bank" } });
  assert.equal(changedKind.statusCode, 409);
  assert.equal(listRecords(db, "accounts").find(a => a.id === broker.id)!.kind, "broker");
});
