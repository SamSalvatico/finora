import { test } from "node:test";
import assert from "node:assert/strict";
import type { Account, Instrument, Transaction } from "../shared/contracts.ts";
import { entryTable, effectiveSettlement } from "../client/entry-table.ts";
import { emptyTableState, updateTableFilter, queryRows } from "../client/table-query.ts";

export const account: Account = { id: "a", name: "Broker A", institution: "Bank", kind: "broker", trackingStart: null, trackingEnd: null, holdsCash: true };
export const instrument: Instrument = { id: "i", name: "Example ETF", isin: "ISIN-I", assetType: "etf", exposure: "equity", quotation: "per-unit", defaultBrokerId: null, market: null, eodhdTicker: null, eodhdExchange: null, eodhdQuotationConfirmed: false };
const transaction: Transaction = { id: "t", accountId: "a", instrumentId: "i", date: "2024-01-01", action: "buy", quantity: "0.1", quote: "0.2", fee: "9", actualTotal: null, withinDayOrder: 1 };

test("entry filters use the cell's exact effective settlement including explicit zero", () => {
  assert.equal(effectiveSettlement(transaction, [instrument]), "0.02");
  assert.equal(effectiveSettlement({ ...transaction, quantity: "10000", quote: "98.5" }, [{ ...instrument, quotation: "percentage" }]), "9850");
  assert.equal(effectiveSettlement({ ...transaction, actualTotal: "0" }, [instrument]), "0");
  const definition = entryTable("transactions", [account], [instrument]);
  const state = updateTableFilter(definition, emptyTableState(), "actualTotal", { mode: "range", min: "0,02", max: "0,02" });
  assert.deepEqual(queryRows([transaction], definition, state), [transaction]);
  assert.equal(queryRows([transaction], definition, { ...state, search: "isin-i" }).length, 1);
  const missing = updateTableFilter(definition, emptyTableState(), "transactionRef", { mode: "missing" });
  assert.equal(queryRows([transaction], definition, missing).length, 1);
});
