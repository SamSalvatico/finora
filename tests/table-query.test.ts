import { test } from "node:test";
import assert from "node:assert/strict";
import { UNAVAILABLE, emptyTableState, updateTableFilter, queryRows, cycleTableSort, resetTableFilters, hasTableFilters } from "../apps/web/src/table-query.ts";
import type { TableDefinition, TableState, TableValue } from "../apps/web/src/table-query.ts";

type Row = { id: string; name: string; account: string | null; amount: TableValue; date: string };
const definition: TableDefinition<Row> = {
  id: "test", label: "Test records", search: row => [row.name, row.id],
  fields: [
    { id: "account", label: "Account", type: "choice", value: row => row.account, nullable: true },
    { id: "amount", label: "Amount", type: "decimal", value: row => row.amount, nullable: true },
    { id: "date", label: "Date", type: "date", value: row => row.date },
  ],
};
const rows: Row[] = [
  { id: "a", name: "Alpha ETF", account: "a", amount: "10", date: "2024-01-01" },
  { id: "b", name: "Beta ETF", account: "b", amount: "2", date: "2024-02-01" },
  { id: "c", name: "Gamma Bond", account: null, amount: null, date: "2024-03-01" },
];
const ids = (state: TableState, source = rows) => queryRows(source, definition, state).map(row => row.id);

test("table queries combine field AND with selection OR and literal search", () => {
  let state = updateTableFilter(definition, emptyTableState(), "account", { mode: "values", values: [{ value: "a", label: "A" }, { value: "b", label: "B" }] });
  assert.deepEqual(ids(state), ["a", "b"]);
  state = updateTableFilter(definition, { ...state, search: "ETF" }, "amount", { mode: "range", min: "3", max: "10" });
  assert.deepEqual(ids(state), ["a"]);
  assert.deepEqual(ids({ ...state, search: "a.*" }), []);
  state = updateTableFilter(definition, emptyTableState(), "account", { mode: "values", values: [{ value: null, label: "Unassigned" }, { value: "a", label: "A" }] });
  assert.deepEqual(ids(state), ["a", "c"]);
});

test("ranges include bounds and preserve exact decimal precision", () => {
  const source = rows.map((r, index) => ({ ...r, amount: ["100000000000000000000.01", "100000000000000000000.02", "0"][index] }));
  const state = updateTableFilter(definition, emptyTableState(), "amount", { mode: "range", min: "100000000000000000000,02" });
  assert.deepEqual(ids(state, source), ["b"]);
  const date = updateTableFilter(definition, emptyTableState(), "date", { mode: "range", min: "01/01/2024", max: "01/02/2024" });
  assert.deepEqual(ids(date), ["a", "b"]);
});

test("invalid drafts retain the previous field criterion while other filters change", () => {
  let state = updateTableFilter(definition, emptyTableState(), "amount", { mode: "range", min: "5" });
  for (const draft of [{ mode: "range" as const, min: "oops" }, { mode: "range" as const, min: "9", max: "1" }]) {
    state = updateTableFilter(definition, state, "amount", draft);
    assert.ok(state.errors.amount);
    assert.deepEqual(ids(state), ["a"]);
  }
  state = updateTableFilter(definition, state, "date", { mode: "range", max: "31/02/2024" });
  assert.ok(state.errors.date);
  state = { ...state, search: "Beta" };
  assert.deepEqual(ids(state), []);
  const reset = resetTableFilters({ ...state, sort: { field: "amount", direction: "desc" } });
  assert.deepEqual(reset.sort, { field: "amount", direction: "desc" });
  assert.deepEqual(reset.errors, {});
  assert.deepEqual(reset.drafts, {});
  assert.equal(hasTableFilters(reset), false);
});

test("missing values differ from zero and unavailable observations", () => {
  const source: Row[] = [...rows, { ...rows[0], id: "zero", amount: "0" }, { ...rows[0], id: "loading", amount: UNAVAILABLE }];
  const missing = updateTableFilter(definition, emptyTableState(), "amount", { mode: "missing" });
  assert.deepEqual(ids(missing, source), ["c"]);
  const present = updateTableFilter(definition, missing, "amount", { mode: "present" });
  assert.deepEqual(ids(present, source), ["a", "b", "zero"]);
  const range = updateTableFilter(definition, present, "amount", { mode: "range", min: "0", max: "0" });
  assert.deepEqual(ids(range, source), ["zero"]);
});

test("sort cycles preserve default ties, exact comparisons, null placement and source arrays", () => {
  const source = ["10", null, "100000000000000000000.02", "2", "100000000000000000000.01", "2"].map((amount, index) => ({ ...rows[0], id: String(index), amount }));
  const original = source.map(row => row.id);
  let state = cycleTableSort(emptyTableState(), "amount");
  assert.deepEqual(ids(state, source), ["3", "5", "0", "4", "2", "1"]);
  state = cycleTableSort(state, "amount");
  assert.deepEqual(ids(state, source), ["2", "4", "0", "3", "5", "1"]);
  assert.deepEqual(ids(cycleTableSort(state, "amount"), source), original);
  assert.deepEqual(source.map(row => row.id), original);
});

test("selected labels remain available when a new scope removes the choice", () => {
  const state = updateTableFilter(definition, emptyTableState(), "account", { mode: "values", values: [{ value: "gone", label: "Former account" }] });
  assert.deepEqual(ids(state), []);
  assert.equal(state.filters.account.values?.[0].label, "Former account");
});

test("choice columns sort by their displayed names rather than record IDs", () => {
  const named: TableDefinition<Row> = { ...definition, fields: [{ ...definition.fields[0], sortValue: row => row.account === "a" ? "Zulu" : "Alpha" }] };
  assert.deepEqual(queryRows(rows.slice(0, 2), named, cycleTableSort(emptyTableState(), "account")).map(row => row.id), ["b", "a"]);
});
