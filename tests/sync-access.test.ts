import { test } from "node:test";
import assert from "node:assert/strict";
import { openDatabase } from "@financial-life/data/node/db";
import { createBackup } from "@financial-life/data/node/backups";
import {
  initializeReplica,
  enrollReplica,
  blockReplica,
} from "../packages/sync/src/local.ts";
import {
  assertFinancialWrite,
  withFinancialWrite,
  withSyncExchange,
} from "../packages/sync/src/access.ts";
test("native operation boundaries reject overlapping async writes and exchanges, then release after failures", async () => {
  const db = openDatabase(":memory:");
  initializeReplica(db);
  let release!: () => void, start!: () => void;
  const waiting = new Promise<void>((r) => (release = r)),
    started = new Promise<void>((r) => (start = r));
  try {
    const pending = withFinancialWrite(db, async () => {
      start();
      await waiting;
    });
    await started;
    await assert.rejects(() => withSyncExchange(db, async () => {}), /pending/);
    release();
    await pending;
    await assert.rejects(
      () =>
        withSyncExchange(db, async () => {
          assert.throws(() => assertFinancialWrite(db), /sync/);
          throw new Error("offline");
        }),
      /offline/,
    );
    assert.doesNotThrow(() => assertFinancialWrite(db));
    enrollReplica(
      db,
      { datasetId: "test", generationId: "one" },
      createBackup(db, { staleDays: 7, priceDateGapDays: 7 }),
    );
    blockReplica(db, "conflict", { kind: "records" }, []);
    await assert.rejects(
      () => withFinancialWrite(db, async () => {}),
      /read-only/,
    );
    await withSyncExchange(db, async () => {});
  } finally {
    release();
    db.close();
  }
});
