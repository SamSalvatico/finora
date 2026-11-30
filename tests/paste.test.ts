import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePaste, resolvePaste } from "@financial-life/domain/paste";
const accounts = [
  {
    id: "a",
    name: "Broker",
    institution: "Bank",
    kind: "broker" as const,
    trackingStart: null,
    trackingEnd: null,
    holdsCash: true,
  },
];
const instruments = [
  {
    id: "i",
    name: "ETF",
    isin: "ISIN1",
    assetType: "etf" as const,
    exposure: "unspecified" as const,
    quotation: "per-unit" as const,
    defaultBrokerId: null, market: null, eodhdTicker: null, eodhdExchange: null, eodhdQuotationConfirmed: false,
  },
];
const context = {
  accounts,
  instruments,
  selectedAccountId: "a",
  selectedInstrumentId: "i",
};
test("fixed TSV columns preserve raw precision and normalize locale dates and optional cells", () => {
  const raw = parsePaste(
    "transactions",
    "29/02/2024\tBroker\tISIN1\tbuy\t0,125\t8\t0,01\t\tfirst\r\n2024-03-01\t\t\tsell\t0.025\t9\r\n",
  );
  assert.equal(raw.length, 2);
  assert.equal(raw[0].cells.quantity, "0,125");
  const resolved = resolvePaste(raw, context);
  assert.deepEqual(resolved.errors, []);
  assert.deepEqual(
    resolved.rows.map((r) => r.value),
    [
      {
        date: "2024-02-29",
        accountId: "a",
        instrumentId: "i",
        action: "buy",
        quantity: "0.125",
        quote: "8",
        fee: "0.01",
        actualTotal: null,
        note: "first",
      },
      {
        date: "2024-03-01",
        accountId: "a",
        instrumentId: "i",
        action: "sell",
        quantity: "0.025",
        quote: "9",
        fee: "0",
        actualTotal: null,
        note: "",
      },
    ],
  );
  assert.deepEqual(
    resolvePaste(parsePaste("prices", "2024-01-01\tISIN1\t8,50"), context)
      .rows[0].value,
    { date: "2024-01-01", instrumentId: "i", quote: "8.50" },
  );
  assert.deepEqual(
    resolvePaste(parsePaste("cash", "01/01/2024\ta\t-10,00"), context).rows[0]
      .value,
    { date: "2024-01-01", accountId: "a", balance: "-10.00" },
  );
});
test("wrong column counts and invalid values have original row-specific errors", () => {
  assert.equal(
    resolvePaste(parsePaste("prices", "2024-01-01\tETF\t8\textra"), context)
      .errors[0].row,
    1,
  );
  const resolved = resolvePaste(
    parsePaste(
      "transactions",
      "31/02/2024\tBroker\tETF\tbuy\t1,000.5\t5\n\n2024-01-01\tBroker\tETF\tunknown\t1\t5",
    ),
    context,
  );
  assert.ok(resolved.errors.some((e) => e.row === 1 && e.field === "date"));
  assert.ok(resolved.errors.some((e) => e.row === 1 && e.field === "quantity"));
  assert.ok(resolved.errors.some((e) => e.row === 2));
  assert.ok(resolved.errors.some((e) => e.row === 3 && e.field === "action"));
});
test("entity resolution is explicit and unknown rows cannot invent inheritance", () => {
  const twins = [...instruments, { ...instruments[0], id: "j", isin: "ISIN2" }];
  const ambiguous = resolvePaste(parsePaste("prices", "2024-01-01\tETF\t5"), {
    ...context,
    instruments: twins,
  });
  assert.ok(ambiguous.errors.some((e) => e.field === "instrumentId"));
  assert.equal(
    resolvePaste(parsePaste("prices", "2024-01-01\tISIN2\t5"), {
      ...context,
      instruments: twins,
    }).rows[0].draft.instrumentId,
    "j",
  );
  const unresolved = resolvePaste(
    parsePaste("cash", "2024-01-01\tUnknown\t5\n2024-01-02\t\t6"),
    context,
  );
  assert.deepEqual(
    unresolved.errors.filter((e) => e.field === "accountId").map((e) => e.row),
    [1, 2],
  );
  assert.equal(accounts.length, 1);
  assert.equal(instruments.length, 1);
});
