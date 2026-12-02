import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
import { openDatabase, migrate } from "@financial-life/data/node/db";

test("reopen preserves all five record types and decimal precision", () => {
  const dir = mkdtempSync(join(tmpdir(), "financial-life-"));
  try {
    let db = openDatabase(join(dir, "history.sqlite"));
    db.exec(`INSERT INTO accounts(id,name,institution,kind) VALUES('a','Broker','Bank','broker');
      INSERT INTO instruments(id,name,asset_type,quotation) VALUES('i','ETF','etf','per-unit');
      INSERT INTO transactions(id,account_id,instrument_id,date,within_day_order,action,quantity,quote,fee) VALUES('t','a','i','2024-01-01',1,'buy','10','5.7000','0');
      INSERT INTO prices(instrument_id,date,quote) VALUES('i','2024-01-01','8.000');
      INSERT INTO cash_snapshots(account_id,date,balance) VALUES('a','2024-01-01','0');`);
    db.close();
    db = openDatabase(join(dir, "history.sqlite"));
    assert.equal(
      (db.prepare("SELECT quote FROM transactions").get() as { quote: string })
        .quote,
      "5.7000",
    );
    for (const table of [
      "accounts",
      "instruments",
      "transactions",
      "prices",
      "cash_snapshots",
    ]) {
      assert.equal(
        (
          db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as {
            n: number;
          }
        ).n,
        1,
      );
    }
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("constraints reject orphans, duplicate names, ISINs and observation dates", () => {
  const db = openDatabase(":memory:");
  try {
    db.exec(`INSERT INTO accounts(id,name,institution,kind) VALUES('a','Broker','Bank','broker');
      INSERT INTO instruments(id,name,isin,asset_type,quotation) VALUES('i','ETF','ISIN1','etf','per-unit'),('j','Other',NULL,'fund','per-unit'),('k','Third',NULL,'fund','per-unit');
      INSERT INTO prices VALUES('i','2024-01-01','5');
      INSERT INTO cash_snapshots VALUES('a','2024-01-01','0');`);
    assert.throws(() =>
      db.exec("INSERT INTO prices VALUES('missing','2024-01-01','5')"),
    );
    assert.throws(() =>
      db.exec("INSERT INTO prices VALUES('i','2024-01-01','6')"),
    );
    assert.throws(() =>
      db.exec("INSERT INTO cash_snapshots VALUES('a','2024-01-01','1')"),
    );
    assert.throws(() =>
      db.exec(
        "INSERT INTO accounts(id,name,institution,kind) VALUES('b','Broker','Bank','bank')",
      ),
    );
    assert.throws(() =>
      db.exec(
        "INSERT INTO instruments(id,name,isin,asset_type,quotation) VALUES('l','Fourth','ISIN1','etf','per-unit')",
      ),
    );
    assert.throws(() => db.exec("DELETE FROM instruments WHERE id='i'"));
  } finally {
    db.close();
  }
});

test("migrations repeat safely and a failed incremental migration rolls back", () => {
  const db = openDatabase(":memory:");
  try {
    db.exec(
      "INSERT INTO accounts(id,name,institution,kind) VALUES('a','Keep','Bank','bank')",
    );
    migrate(db);
    const version = db.pragma("user_version", { simple: true });
    assert.throws(() =>
      migrate(db, [
        {
          version: Number(version) + 1,
          sql: "CREATE TABLE temporary_failure(x); INSERT INTO absent VALUES(1);",
        },
      ]),
    );
    assert.equal(db.pragma("user_version", { simple: true }), version);
    assert.equal(
      db
        .prepare(
          "SELECT name FROM sqlite_master WHERE name='temporary_failure'",
        )
        .get(),
      undefined,
    );
    assert.equal(
      (db.prepare("SELECT name FROM accounts").get() as { name: string }).name,
      "Keep",
    );
  } finally {
    db.close();
  }
});

test("local app serves health and rejects unknown API routes", async () => {
  const { createAuthenticatedApi } = await import("./helpers/authenticated-api.ts");
  const db = openDatabase(":memory:");
  const {app, inject} = await createAuthenticatedApi({ db });
  try {
    assert.deepEqual((await inject("/api/health")).json(), {
      status: "ok",
    });
    assert.equal((await inject("/api/unknown")).statusCode, 404);
  } finally {
    await app.close();
    db.close();
  }
});


test("version one transactions upgrade without changing their data", () => {
  const db = new Database(":memory:");
  try {
    db.exec(readFileSync(new URL(import.meta.resolve("@financial-life/data/migrations/001-initial.sql")), "utf8"));
    db.pragma("user_version = 1");
    db.exec(`INSERT INTO accounts(id,name,institution,kind) VALUES('a','Broker','Bank','broker');
      INSERT INTO instruments(id,name,asset_type,quotation) VALUES('i','ETF','etf','per-unit');
      INSERT INTO transactions(id,account_id,instrument_id,date,within_day_order,action,quantity,quote,fee) VALUES('t','a','i','2024-01-01',7,'buy','10.00','5.7000','0');`);
    migrate(db);
    assert.deepEqual(db.prepare("SELECT id, quantity, quote, within_day_order, transaction_ref FROM transactions").get(), { id: "t", quantity: "10.00", quote: "5.7000", within_day_order: 7, transaction_ref: null });
  } finally { db.close(); }
});

test("existing accounts upgrade to holding cash by default and retain an explicit opt out", () => {
  const db = new Database(":memory:");
  try {
    db.exec(readFileSync(new URL(import.meta.resolve("@financial-life/data/migrations/001-initial.sql")), "utf8"));
    db.pragma("user_version = 1");
    db.exec("INSERT INTO accounts(id,name,institution,kind) VALUES('a','Old account','Bank','broker')");
    migrate(db);
    assert.equal((db.prepare("SELECT holds_cash FROM accounts").get() as any).holds_cash, 1);
    db.exec("UPDATE accounts SET holds_cash=0");
    migrate(db);
    assert.equal((db.prepare("SELECT holds_cash FROM accounts").get() as any).holds_cash, 0);
    assert.throws(() => db.exec("UPDATE accounts SET holds_cash=2"));
  } finally { db.close(); }
});
