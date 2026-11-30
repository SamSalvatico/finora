import { test } from "node:test";
import assert from "node:assert/strict";
import * as display from "../apps/web/src/api.ts";

test("display numbers round to two decimals without losing precision for large amounts", () => {
  assert.equal(typeof display.formatNumber, "function");
  for (const [value, expected] of [
    ["108.8315789473684210526315789473684210526", "108.83"],
    ["1.005", "1.01"], ["-1.005", "-1.01"], ["0", "0.00"],
    ["100000000000000000000.015", "100000000000000000000.02"],
    [null, "Unavailable"],
  ] as const) assert.equal(display.formatNumber(value), expected);
  assert.equal(display.money("1.005"), "1.01 EUR");
});

test("preview formatting only rounds valid financial values", () => {
  assert.equal(typeof display.displayField, "function");
  assert.equal(display.displayField("quote", "108.8315789473684"), "108.83");
  assert.equal(display.displayField("actual_total", "1.005"), "1.01");
  assert.equal(display.displayField("quote", "invalid"), "invalid");
  assert.equal(display.displayField("quote", ""), "");
  assert.equal(display.displayField("quantity", null), null);
  assert.equal(display.displayField("transaction_ref", "000123"), "000123");
  assert.equal(display.displayField("note", "108.8315789473684"), "108.8315789473684");
});

test('income preview follows the shared EUR decimal display convention', () => {
  assert.equal(display.displayField('amount', '1.005'), '1.01');
  assert.equal(display.displayField('amount', '0'), '0.00');
});
