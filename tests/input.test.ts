import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDate, parseDecimal, draftToRow } from "@financial-life/domain/input";
test("calendar dates are real, timezone-free, and ISO is paste-only", () => {
  assert.equal(parseDate("29/02/2024", false), "2024-02-29");
  assert.equal(parseDate("2024-03-31", true), "2024-03-31");
  for (const text of [
    "29/02/2023",
    "31/04/2024",
    "00/01/2024",
    "01/13/2024",
    "2024-03-31T00:00:00Z",
    "1/1/2024",
    "01/01/0000",
  ])
    assert.throws(() => parseDate(text, true), text);
  assert.throws(() => parseDate("2024-01-01", false));
});
test("decimal normalization preserves precision and rejects grouping or nondecimal syntax", () => {
  for (const [input, want] of [
    ["12,3400", "12.3400"],
    ["0.125", "0.125"],
    ["-42,00", "-42.00"],
    [" 5 ", "5"],
  ])
    assert.equal(parseDecimal(input), want);
  for (const input of [
    "1,234.56",
    "1.234,56",
    "1 000",
    "1,000,000",
    "1e3",
    "Infinity",
    "NaN",
    "",
    ".",
    "--1",
  ])
    assert.throws(() => parseDecimal(input), input);
});


test("transaction drafts retain a trimmed reference and represent blank as absent", () => {
  const draft = { date: "01/01/2024", accountId: "a", instrumentId: "i", action: "buy", quantity: "1", quote: "2", fee: "0", actualTotal: "", transactionRef: " 000123 ", note: "" };
  assert.equal((draftToRow("transactions", draft).row as any).transactionRef, "000123");
  assert.equal((draftToRow("transactions", { ...draft, transactionRef: " " }).row as any).transactionRef, null);
});
