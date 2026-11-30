import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openDatabase } from "@financial-life/data/node/db";
import {
  createBackup,
  validateBackup,
  checksum,
  previewRestore,
  restoreBackup,
  backupStatus,
} from "@financial-life/data/node/backups";
import {
  initializeReplica,
  enrollReplica,
  freezeChanges,
  replicaStatus,
  blockReplica,
} from "../packages/sync/src/local.ts";
import {
  applyReplica,
  replicaToken,
  financialDataEqual,
} from "../packages/sync/src/apply.ts";
const config = { staleDays: 7, priceDateGapDays: 7 },
  fixture = JSON.parse(
    readFileSync("apps/mobile/src/native-fixture.json", "utf8"),
  ).backup;
test("storage row order does not count as a financial change while record values still do", () => {
  const reordered = structuredClone(fixture.data);
  for (const rows of Object.values(reordered) as any[][]) rows.reverse();
  assert.equal(financialDataEqual(fixture.data, reordered), true);
  reordered.accounts[0].name = "Changed";
  assert.equal(financialDataEqual(fixture.data, reordered), false);
});
function setup() {
  const db = openDatabase(":memory:");
  const p = previewRestore(db, fixture, config);
  restoreBackup(db, fixture, config, p.token, "before");
  initializeReplica(db);
  enrollReplica(
    db,
    { datasetId: "apply", generationId: "generation" },
    createBackup(db, config),
  );
  return db;
}
function candidate(db: ReturnType<typeof setup>) {
  const b = createBackup(db, config);
  b.data.accounts[0].name = "Accepted remote name";
  b.checksum = checksum(b);
  return b;
}
test("validated apply retains every financial row and manual recovery, suppresses capture and advances only the instance request epoch", () => {
  const db = setup();
  try {
    const b = candidate(db),
      before = backupStatus(db);
    blockReplica(db, "Test conflict", {}, []);
    applyReplica(db, b, [], replicaToken(db), validateBackup);
    assert.deepEqual(createBackup(db, config).data, b.data);
    assert.deepEqual(backupStatus(db).recovery, before.recovery);
    assert.notEqual(backupStatus(db).generation, before.generation);
    assert.equal(replicaStatus(db).generationId, "generation");
    assert.equal(replicaStatus(db).pendingChanges, 0);
    assert.equal(replicaStatus(db).blocked, false);
  } finally {
    db.close();
  }
});
test("stale, invalid or interrupted remote apply preserves active data, queued edits, conflict state and recovery", () => {
  const db = setup();
  try {
    const b = candidate(db),
      token = replicaToken(db);
    db.prepare(
      "UPDATE accounts SET institution='Local correction' WHERE id=?",
    ).run(b.data.accounts[0].id);
    assert.throws(
      () => applyReplica(db, b, [], token, validateBackup),
      /changed|pending/,
    );
    freezeChanges(db);
    const before = createBackup(db, config),
      recovery = backupStatus(db);
    const invalid = structuredClone(b);
    invalid.data.transactions[0].quantity = "not-a-number";
    invalid.checksum = checksum(invalid);
    assert.throws(() =>
      applyReplica(db, invalid, [], replicaToken(db), validateBackup),
    );
    assert.deepEqual(createBackup(db, config).data, before.data);
    db.exec(
      "CREATE TRIGGER test_apply_failure AFTER INSERT ON accounts BEGIN SELECT RAISE(ABORT,'interrupted apply'); END",
    );
    blockReplica(db, "Conflict retained", {}, []);
    assert.throws(
      () => applyReplica(db, b, [], replicaToken(db), validateBackup),
      /interrupted apply/,
    );
    assert.deepEqual(createBackup(db, config).data, before.data);
    assert.deepEqual(backupStatus(db), recovery);
    assert.equal(replicaStatus(db).blocked, true);
    assert.equal(replicaStatus(db).pendingUploads, 1);
  } finally {
    db.close();
  }
});
