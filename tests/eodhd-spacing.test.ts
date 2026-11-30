import { test } from "node:test";
import assert from "node:assert/strict";
import { isAutomaticPriceDateAllowed } from "@financial-life/domain/eodhd-spacing";

test("automatic price dates are separated by at least seven calendar days", () => {
  for (const date of ["2026-11-13", "2026-11-27"]) assert.equal(isAutomaticPriceDateAllowed(date, "2026-11-20", 7), true);
  for (const date of ["2026-11-14", "2026-11-20", "2026-11-26"]) assert.equal(isAutomaticPriceDateAllowed(date, "2026-11-20", 7), false);
  assert.equal(isAutomaticPriceDateAllowed("2024-03-03", "2024-02-25", 7), true);
  assert.equal(isAutomaticPriceDateAllowed("2026-03-29", "2026-03-22", 7), true);
  assert.equal(isAutomaticPriceDateAllowed("2026-11-20", null, 7), true);
});
