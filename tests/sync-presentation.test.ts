import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chooseVersion,
  syncPhaseLabel,
  replacementSources,
} from "../packages/sync/src/presentation.ts";
test("complete version choices retain corrections and duplicate dependency rows", () => {
  const record = {
    table: "review_dependencies",
    key: ["2026-01", "a", "cash"],
  } as const;
  const rows = [{ source_id: "x" }, { source_id: "x" }];
  const draft = JSON.stringify([
    { table: "accounts", key: ["a"], rows: [{ id: "a", name: "Corrected" }] },
  ]);
  const result = JSON.parse(chooseVersion(draft, record, rows));
  assert.equal(result[0].rows[0].name, "Corrected");
  assert.deepEqual(result[1].rows, rows);
  assert.equal(
    JSON.parse(chooseVersion(JSON.stringify(result), record, null)).length,
    2,
  );
  assert.equal(
    JSON.parse(chooseVersion(JSON.stringify(result), record, null))[1].rows,
    null,
  );
  assert.throws(() => chooseVersion("unfinished JSON", record, rows));
});
test("status limits success claims and exposes every concurrent replacement", () => {
  assert.equal(syncPhaseLabel("up-to-date"), "Observed changes exchanged");
  assert.deepEqual(
    replacementSources({
      kind: "generation",
      details: [{ generationId: "one" }, { generationId: "two" }],
    }),
    ["one", "two"],
  );
  assert.deepEqual(
    replacementSources({
      kind: "generation",
      details: { generationId: "new" },
    }),
    ["new"],
  );
});
