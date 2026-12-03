import type { Database } from "@financial-life/data/database";
import type { PortableBackup, BackupRow } from "@financial-life/data/backups";
import {
  portableTables,
  datasetGeneration,
} from "@financial-life/data/portable/backups";
import { randomUUID, sha256 } from "@financial-life/data/portable/crypto";
import { canonical, makeBatch } from "./protocol.ts";
import { replicaStatus } from "./local.ts";
import { recordSchema } from "./schema.ts";
import { initializeSupport, putProperty } from "./replica-support.ts";
export function replicaToken(db: Database): string {
  const state = db
    .prepare(
      "SELECT dataset_id,generation_id,frontier_json,blocked,reason,details_json FROM sync_state WHERE singleton=1",
    )
    .get();
  const journal = db
    .prepare("SELECT max(seq) AS last,count(*) AS count FROM sync_journal")
    .get();
  const batches = db
    .prepare("SELECT max(seq) AS last,count(*) AS count FROM sync_batches")
    .get();
  return sha256(canonical([state, datasetGeneration(db), journal, batches]));
}
const rowSet = (data: Record<string, BackupRow[]>) =>
  canonical(
    Object.fromEntries(
      portableTables.map((t) => [t, (data[t] ?? []).map(canonical).sort()]),
    ),
  );
export const financialDataEqual = (
  left: Record<string, BackupRow[]>,
  right: Record<string, BackupRow[]>,
) => rowSet(left) === rowSet(right);
/** The candidate is validated off the active database, then installed with its causal state atomically. */
export function applyReplica(
  db: Database,
  raw: unknown,
  frontier: string[],
  expected: string,
  validate: (raw: unknown) => PortableBackup,
) {
  const backup = validate(raw);
  db.transaction(() => {
    const status = replicaStatus(db);
    if (!status.enrolled) throw new Error("Sync replica is not enrolled");
    if (expected !== replicaToken(db))
      throw new Error("Sync data changed; retry before applying");
    if (status.pendingChanges)
      throw new Error(
        "Sync has pending edits that must be frozen before applying",
      );
    makeBatch(
      { datasetId: status.datasetId!, generationId: status.generationId! },
      frontier,
      [],
    );
    initializeSupport(db);
    db.prepare("UPDATE sync_state SET suppress=1 WHERE singleton=1").run();
    for (const table of [...portableTables].reverse())
      db.prepare("DELETE FROM " + table).run();
    for (const table of portableTables) {
      const columns = recordSchema[table].columns;
      const insert = db.prepare(
        `INSERT INTO ${table}(${columns.join(",")}) VALUES(${columns.map(() => "?").join(",")})`,
      );
      for (const row of backup.data[table])
        insert.run(...columns.map((c) => row[c]));
    }
    const installed = Object.fromEntries(
      portableTables.map((t) => [
        t,
        db.prepare("SELECT * FROM " + t).all() as BackupRow[],
      ]),
    );
    if (!financialDataEqual(installed, backup.data))
      throw new Error("Sync candidate changed while being applied");
    const epoch = randomUUID();
    db.prepare(
      "UPDATE dataset_generation SET generation=? WHERE singleton=1",
    ).run(epoch);
    putProperty(db, "instanceEpoch", epoch);
    db.prepare(
      "UPDATE sync_state SET frontier_json=?,blocked=0,reason=NULL,details_json=NULL,suppress=0 WHERE singleton=1",
    ).run(canonical([...new Set(frontier)].sort()));
  }).immediate();
}
