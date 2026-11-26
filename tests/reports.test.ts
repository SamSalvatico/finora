import { test } from "node:test";
import assert from "node:assert/strict";
import { openDatabase } from "../server/db.ts";
import { holdingsAt, wealthSeries, comparePeriod } from "../server/reports.ts";
import { createMetadata, saveBatch, mutateRecord } from "../server/records.ts";
import { buildApp } from "../server/app.ts";
import { history } from "./fixtures/history.ts";
const all = { includeCash: true };
function setup() {
  const db = openDatabase(":memory:");
  db.exec(
    "INSERT INTO accounts(id,name,institution,kind) VALUES('a','Broker','Bank','broker'); INSERT INTO instruments(id,name,asset_type,quotation) VALUES('i','ETF','etf','per-unit')",
  );
  saveBatch(
    db,
    {
      kind: "transactions",
      rows: history.map(({ id, withinDayOrder, ...row }) => row),
    },
    false,
  );
  return db;
}
test("holdings use eligible price and cash independently with explicit source dates", () => {
  const db = setup();
  try {
    saveBatch(db, {
      kind: "prices",
      rows: [
        { instrumentId: "i", date: "2024-03-01", quote: "8" },
        { instrumentId: "i", date: "2024-05-01", quote: "100" },
      ],
    });
    saveBatch(db, {
      kind: "cash",
      rows: [{ accountId: "a", date: "2024-01-01", balance: "0" }],
    });
    const report = holdingsAt(db, "2024-04-01", all);
    assert.equal(report.total, "120");
    assert.equal(report.holdings[0].remainingCost, "97.5");
    assert.equal(report.holdings[0].value, "120");
    assert.equal(report.holdings[0].unrealizedProfitLoss, "22.5");
    assert.equal(report.holdings[0].priceDate, "2024-03-01");
    assert.equal(report.cash[0].sourceDate, "2024-01-01");
    assert.equal(holdingsAt(db, "2024-02-01", all).total, null);
    mutateRecord(db, "prices", ["i", "2024-03-01"], { quote: "9" });
    assert.equal(holdingsAt(db, "2024-04-01", all).total, "135");
    mutateRecord(db, "cash", ["a", "2024-01-01"], { balance: "-5" });
    assert.equal(holdingsAt(db, "2024-04-01", all).total, "130");
  } finally {
    db.close();
  }
});
test("missing observations remain incomplete, zero holdings need no price", () => {
  const db = setup();
  try {
    const missing = holdingsAt(db, "2024-03-01", all);
    assert.equal(missing.complete, false);
    assert.equal(missing.total, null);
    assert.equal(missing.knownSubtotal, "0");
    assert.equal(missing.cash[0].value, null);
    assert.equal(
      comparePeriod(db, "2024-01-01", "2024-03-01", all).absoluteChange,
      null,
    );
    saveBatch(db, {
      kind: "transactions",
      rows: [
        {
          accountId: "a",
          instrumentId: "i",
          date: "2024-04-01",
          action: "redemption",
          quantity: "15",
          quote: "0",
          fee: "0",
          actualTotal: null,
        },
      ],
    });
    const zero = holdingsAt(db, "2024-04-01", { includeCash: false });
    assert.equal(zero.total, "0");
    assert.equal(zero.holdings[0].value, "0");
    assert.equal(zero.holdings[0].priceDate, null);
    assert.equal(
      comparePeriod(db, "2024-04-01", "2024-04-02", { includeCash: false })
        .percentageChange,
      null,
    );
  } finally {
    db.close();
  }
});
test("nominal quotations, separate account costs and tracking boundaries respect filters", () => {
  const db = setup();
  try {
    const b = createMetadata(db, "accounts", {
      name: "Second",
      institution: "B",
      kind: "broker",
      trackingStart: "2024-03-01",
      trackingEnd: "2024-03-31",
    });
    const bond = createMetadata(db, "instruments", {
      name: "Bond",
      assetType: "bond",
      quotation: "percentage",
    });
    saveBatch(db, {
      kind: "transactions",
      rows: [
        {
          accountId: b.id,
          instrumentId: bond.id,
          date: "2024-02-01",
          action: "buy",
          quantity: "10000",
          quote: "98",
          fee: "10",
          actualTotal: null,
        },
        {
          accountId: b.id,
          instrumentId: "i",
          date: "2024-02-01",
          action: "buy",
          quantity: "1",
          quote: "20",
          fee: "0",
          actualTotal: null,
        },
      ],
    });
    saveBatch(db, {
      kind: "prices",
      rows: [
        { instrumentId: bond.id, date: "2024-02-01", quote: "98.5" },
        { instrumentId: "i", date: "2024-02-01", quote: "8" },
      ],
    });
    saveBatch(db, {
      kind: "cash",
      rows: [{ accountId: b.id, date: "2024-02-01", balance: "0" }],
    });
    const second = holdingsAt(db, "2024-03-01", { ...all, accountIds: [b.id] });
    assert.equal(
      second.holdings.find((h) => h.instrumentId === bond.id)!.value,
      "9850",
    );
    assert.equal(
      second.holdings.find((h) => h.instrumentId === "i")!.averageCost,
      "20",
    );
    assert.equal(
      holdingsAt(db, "2024-02-29", { ...all, accountIds: [b.id] }).total,
      "0",
    );
    assert.equal(
      holdingsAt(db, "2024-03-31", {
        ...all,
        accountIds: [b.id],
        assetTypes: ["bond"],
      }).total,
      "9850",
    );
    assert.equal(
      holdingsAt(db, "2024-04-01", { ...all, accountIds: [b.id] }).total,
      "0",
    );
    assert.equal(
      holdingsAt(db, "2024-03-01", { includeCash: false, accountIds: ["a"] })
        .holdings[0].averageCost,
      "6.5",
    );
  } finally {
    db.close();
  }
});
test("wealth series is end-of-day carried values and comparison is wealth change", () => {
  const db = openDatabase(":memory:");
  try {
    db.exec(
      "INSERT INTO accounts(id,name,institution,kind) VALUES('a','Cash','Bank','bank')",
    );
    saveBatch(db, {
      kind: "cash",
      rows: [
        { accountId: "a", date: "2024-01-02", balance: "100" },
        { accountId: "a", date: "2024-01-04", balance: "125" },
      ],
    });
    assert.deepEqual(
      wealthSeries(db, "2024-01-01", "2024-01-04", all).map((p) => p.total),
      [null, "100", "100", "125"],
    );
    const comparison = comparePeriod(db, "2024-01-02", "2024-01-04", all);
    assert.equal(comparison.absoluteChange, "25");
    assert.equal(comparison.percentageChange, "25");
    assert.throws(() => wealthSeries(db, "2024-01-04", "2024-01-01", all));
    assert.throws(() => holdingsAt(db, "2024-02-30", all));
  } finally {
    db.close();
  }
});
test("report API exposes filtered decimal results and rejects malformed ranges", async () => {
  const db = setup(),
    app = buildApp({ db });
  try {
    const response = await app.inject(
      "/api/reports/holdings?date=2024-03-01&includeCash=false&accountIds=a",
    );
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().holdings[0].remainingCost, "97.5");
    assert.equal(
      (await app.inject("/api/reports/wealth?from=2024-04-01&to=2024-01-01"))
        .statusCode,
      422,
    );
  } finally {
    await app.close();
    db.close();
  }
});
