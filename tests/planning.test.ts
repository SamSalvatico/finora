import { test } from "node:test";
import assert from "node:assert/strict";
import { Decimal } from "decimal.js";
import { calculateAllocation, validateTargets, validateContribution } from "@financial-life/domain/planning";

const scenarios = [
  { values: { equity: "6000", "government-bonds": "4000" }, targets: { equity: "50", "government-bonds": "50" }, budget: "2000", amounts: ["0.00", "2000.00"], deviations: ["0", "0"] },
  { values: { equity: "8000", "government-bonds": "2000" }, targets: { equity: "50", "government-bonds": "50" }, budget: "1000", amounts: ["0.00", "1000.00"], deviations: ["2500", "-2500"] },
  { values: { equity: "6000", "government-bonds": "4000" }, targets: { equity: "50", "government-bonds": "50" }, budget: "10000", amounts: ["4000.00", "6000.00"], deviations: ["0", "0"] },
  { values: { equity: "6500", "government-bonds": "2800", "corporate-bonds": "700" }, targets: { equity: "50", "government-bonds": "30", "corporate-bonds": "20" }, budget: "1000", amounts: ["0.00", "250.00", "750.00"] },
  { values: {}, targets: { equity: "60", "government-bonds": "40" }, budget: "1000", amounts: ["600.00", "400.00"] },
  { values: {}, targets: { equity: "50", "government-bonds": "50" }, budget: "0", amounts: ["0.00", "0.00"] },
  { values: { equity: "6000", "government-bonds": "4000" }, targets: { equity: "50", "government-bonds": "50" }, budget: "0", amounts: ["0.00", "0.00"], deviations: ["1000", "-1000"] },
  { values: {}, targets: { equity: "50", "government-bonds": "50" }, budget: "0.01", amounts: ["0.01", "0.00"] },
  { values: {}, targets: { equity: "33.33", "government-bonds": "33.33", "corporate-bonds": "33.34" }, budget: "0.01", amounts: ["0.00", "0.00", "0.01"] },
];
for (const [index, scenario] of scenarios.entries()) test(`approved allocation example ${index + 1}`, () => {
  const result = calculateAllocation(scenario.values, validateTargets(scenario.targets), scenario.budget);
  assert.equal(result.complete, true);
  const rows = result.rows.filter(row => ["equity", "government-bonds", "corporate-bonds"].includes(row.exposure));
  assert.deepEqual(rows.slice(0, scenario.amounts.length).map(row => row.contribution), scenario.amounts);
  if (scenario.deviations) assert.deepEqual(rows.slice(0, 2).map(row => row.deviationValue), scenario.deviations);
  assert.equal(result.rows.reduce((sum, row) => sum + BigInt(row.contribution!.replace(".", "")), 0n), BigInt(Number(scenario.budget) * 100));
});

test("zero portfolios keep weights unavailable and zero contributions preserve allocation", () => {
  const targets = validateTargets({ equity: "60", "government-bonds": "40" });
  const zero = calculateAllocation({}, targets, "0");
  assert.ok(zero.rows.every(row => row.currentWeight === null && row.projectedWeight === null));
  const positive = calculateAllocation({}, targets, "1000");
  assert.equal(positive.rows.find(row => row.exposure === "equity")!.projectedWeight, "60");
  assert.ok(positive.rows.every(row => row.currentWeight === null));
  const comparison = calculateAllocation({ equity: "6000", "government-bonds": "4000" }, validateTargets({ equity: "50", "government-bonds": "50" }), "0");
  assert.equal(comparison.rows.find(row => row.exposure === "equity")!.deviationPoints, "10");
});

test("Mixed, Other and Unspecified retain full values with zero targets", () => {
  const result = calculateAllocation({ equity: "8000", mixed: "2000", other: "100", unspecified: "100" }, validateTargets({ equity: "100" }), "1000");
  assert.equal(result.currentTotal, "10200");
  assert.equal(result.rows.find(row => row.exposure === "equity")!.contribution, "1000.00");
  assert.equal(result.rows.find(row => row.exposure === "mixed")!.deviationValue, "2000");
  assert.equal(result.rows.find(row => row.exposure === "mixed")!.contribution, "0.00");
});

test("unknown and negative investment values block all recommendations without inventing zeros", () => {
  for (const value of [null, "-1"]) {
    const result = calculateAllocation({ equity: value, mixed: "5" }, validateTargets({ equity: "100" }), "100");
    assert.equal(result.complete, false);
    assert.equal(result.currentTotal, null);
    assert.ok(result.rows.every(row => row.contribution === null && row.projectedWeight === null));
    assert.equal(result.rows.find(row => row.exposure === "equity")!.currentValue, value);
  }
});

test("targets require exactly 100 with two decimal places and preserve unspecified zeros", () => {
  for (const targets of [{ equity: "99.99" }, { equity: "100.01" }, { equity: "-1", mixed: "101" }, { equity: "50.001", mixed: "49.999" }, { equity: "100.000" }, { equity: "NaN" }, { equity: 100 }, { invented: "100" }]) {
    assert.throws(() => validateTargets(targets));
  }
  const valid = validateTargets({ equity: "99.99", mixed: "0.01" });
  assert.equal(valid.unspecified, "0");
  assert.equal(valid.equity, "99.99");
});

test("contribution rejects invalid syntax, negatives and precision instead of rounding", () => {
  for (const amount of ["-1", "0.001", "100.000", "1e2", "NaN", "Infinity", "", 1, null]) assert.throws(() => validateContribution(amount));
  assert.equal(validateContribution("0"), "0");
  assert.equal(validateContribution("10.01"), "10.01");
});

test("largest remainders preserve exact cents for large decimal amounts", () => {
  const result = calculateAllocation({ equity: "0.000000000000000001", "government-bonds": "0.000000000000000002" }, validateTargets({ equity: "50", "government-bonds": "50" }), "9007199254740993.01");
  const rows = result.rows.filter(row => row.contribution !== "0.00");
  assert.deepEqual(rows.map(row => row.contribution), ["4503599627370496.51", "4503599627370496.50"]);
  assert.equal(result.projectedTotal, "9007199254740993.010000000000000003");
});


test("discovery before-and-after values retain honest remaining weight deviations", () => {
  const balanced = calculateAllocation({ equity: "6000", "government-bonds": "4000" }, validateTargets({ equity: "50", "government-bonds": "50" }), "2000");
  const equity = balanced.rows.find(row => row.exposure === "equity")!;
  const bonds = balanced.rows.find(row => row.exposure === "government-bonds")!;
  assert.deepEqual([equity.projectedValue, bonds.projectedValue], ["6000", "6000"]);
  assert.deepEqual([equity.projectedWeight, bonds.projectedWeight], ["50", "50"]);
  const remaining = calculateAllocation({ equity: "8000", "government-bonds": "2000" }, validateTargets({ equity: "50", "government-bonds": "50" }), "1000");
  const rows = remaining.rows.filter(row => ["equity", "government-bonds"].includes(row.exposure));
  assert.deepEqual(rows.map(row => new Decimal(row.projectedWeight!).toFixed(2)), ["72.73", "27.27"]);
  assert.deepEqual(rows.map(row => new Decimal(row.deviationPoints!).toFixed(2)), ["22.73", "-22.73"]);
  const mixed = calculateAllocation({ equity: "8000", mixed: "2000" }, validateTargets({ equity: "100" }), "1000");
  assert.equal(mixed.currentTotal, "10000");
  assert.equal(mixed.rows.find(row => row.exposure === "equity")!.contribution, "1000.00");
  assert.equal(mixed.rows.find(row => row.exposure === "mixed")!.deviationValue, "2000");
});
