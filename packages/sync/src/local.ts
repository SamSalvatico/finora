import type { Database } from "@financial-life/data/database";
import type { PortableBackup } from "@financial-life/data/backups";
import { checksum } from "@financial-life/data/portable/backups";
import {
  canonical,
  identity,
  makeBatch,
  validateBatch,
  MAX_BYTES,
} from "./protocol.ts";
import type { Batch, Identity, Change } from "./protocol.ts";
import { installJournal } from "./journal.ts";

interface State {
  enrolled: number;
  dataset_id: string | null;
  generation_id: string | null;
  baseline_json: string | null;
  frontier_json: string;
  blocked: number;
  reason: string | null;
  details_json: string | null;
  suppress: number;
}
const state = (db: Database) =>
  db.prepare("SELECT * FROM sync_state WHERE singleton=1").get() as State;

/** Operational schema is separate from the portable financial schema and backup format. */
export function initializeReplica(db: Database) {
  db.transaction(() => {
    db.exec(
      "CREATE TABLE IF NOT EXISTS sync_meta(singleton INTEGER PRIMARY KEY CHECK(singleton=1),version INTEGER NOT NULL) STRICT",
    );
    const meta = db
      .prepare("SELECT version FROM sync_meta WHERE singleton=1")
      .get() as { version: number } | undefined;
    if (meta && meta.version !== 1 && meta.version !== 2 && meta.version !== 3)
      throw new Error(
        "Sync database uses an unsupported version. Update the application.",
      );
    db.exec(`CREATE TABLE IF NOT EXISTS sync_state(singleton INTEGER PRIMARY KEY CHECK(singleton=1),enrolled INTEGER NOT NULL DEFAULT 0 CHECK(enrolled IN (0,1)),dataset_id TEXT,generation_id TEXT,baseline_json TEXT,frontier_json TEXT NOT NULL DEFAULT '[]',blocked INTEGER NOT NULL DEFAULT 0 CHECK(blocked IN(0,1)),reason TEXT,details_json TEXT,suppress INTEGER NOT NULL DEFAULT 0 CHECK(suppress IN(0,1))) STRICT;
      INSERT OR IGNORE INTO sync_state(singleton) VALUES(1);
      CREATE TABLE IF NOT EXISTS sync_journal(seq INTEGER PRIMARY KEY AUTOINCREMENT,record_key TEXT NOT NULL,change_json TEXT NOT NULL) STRICT;
      CREATE INDEX IF NOT EXISTS sync_journal_record ON sync_journal(record_key,seq);
      CREATE TABLE IF NOT EXISTS sync_actor(singleton INTEGER PRIMARY KEY CHECK(singleton=1),id TEXT NOT NULL DEFAULT (lower(hex(randomblob(16)))),next_sequence INTEGER NOT NULL DEFAULT 1) STRICT;
      INSERT OR IGNORE INTO sync_actor(singleton) VALUES(1);
      CREATE TABLE IF NOT EXISTS sync_batches(seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT NOT NULL UNIQUE,body_json TEXT NOT NULL,remote_id TEXT,envelope_json TEXT,uploaded INTEGER NOT NULL DEFAULT 0 CHECK(uploaded IN(0,1)),is_local INTEGER NOT NULL DEFAULT 1 CHECK(is_local IN(0,1))) STRICT;`);
    if (meta && meta.version < 3) {
      // Existing transaction capture triggers need the new proceeds column.
      for (const operation of ["insert", "update", "delete"])
        db.exec("DROP TRIGGER IF EXISTS sync_capture_transactions_" + operation);
    }
    installJournal(db);
    db.prepare(
      "INSERT INTO sync_meta VALUES(1,3) ON CONFLICT(singleton) DO UPDATE SET version=excluded.version",
    ).run();
  }).immediate();
}

export function enrollReplica(
  db: Database,
  id: Identity,
  baseline: PortableBackup,
  frontier: string[] = [],
) {
  identity(id);
  makeBatch(id, frontier, []);
  if (checksum(baseline) !== baseline.checksum)
    throw new Error("Sync baseline checksum differs");
  db.transaction(() => {
    if (state(db).enrolled) throw new Error("Sync replica is already enrolled");
    db.prepare(
      "UPDATE sync_state SET enrolled=1,dataset_id=?,generation_id=?,baseline_json=?,frontier_json=? WHERE singleton=1",
    ).run(
      id.datasetId,
      id.generationId,
      canonical(baseline),
      canonical([...new Set(frontier)].sort()),
    );
  }).immediate();
}

export function replicaStatus(db: Database) {
  const s = state(db);
  const pendingChanges = (
    db
      .prepare("SELECT count(DISTINCT record_key) AS count FROM sync_journal")
      .get() as { count: number }
  ).count;
  const pendingUploads = (
    db
      .prepare(
        "SELECT count(*) AS count FROM sync_batches WHERE uploaded=0 AND is_local=1",
      )
      .get() as { count: number }
  ).count;
  return {
    enrolled: s.enrolled === 1,
    datasetId: s.dataset_id,
    generationId: s.generation_id,
    blocked: s.blocked === 1,
    reason: s.reason,
    details: s.details_json === null ? null : JSON.parse(s.details_json),
    frontier: JSON.parse(s.frontier_json) as string[],
    pendingChanges,
    pendingUploads,
  };
}

/** Freezing deletes journal entries only after their immutable batch is retained in the same transaction. */
export function freezeChanges(db: Database): Batch | null {
  return db
    .transaction(() => {
      const s = state(db);
      if (!s.enrolled) throw new Error("Sync replica is not enrolled");
      if (s.blocked)
        throw new Error(
          "Financial data is read-only until sync conflicts are resolved",
        );
      const rows = db
        .prepare(
          "SELECT seq,record_key,change_json FROM sync_journal WHERE seq IN (SELECT max(seq) FROM sync_journal GROUP BY record_key) ORDER BY seq",
        )
        .all() as { seq: number; record_key: string; change_json: string }[];
      if (!rows.length) return null;
      const id = { datasetId: s.dataset_id!, generationId: s.generation_id! },
        parents = JSON.parse(s.frontier_json) as string[];
      const actor = db
        .prepare(
          "SELECT id,next_sequence AS sequence FROM sync_actor WHERE singleton=1",
        )
        .get() as { id: string; sequence: number };
      const selected: typeof rows = [],
        changes: Change[] = [];
      let bytes = new TextEncoder().encode(
        canonical(makeBatch(id, parents, [], actor)),
      ).length;
      for (const row of rows) {
        const change = JSON.parse(row.change_json) as Change;
        const size =
          new TextEncoder().encode(canonical(change)).length +
          (changes.length ? 1 : 0);
        if (bytes + size > MAX_BYTES || changes.length === 10000) {
          if (!changes.length)
            throw new Error(
              "Sync record is too large for a 2 MiB batch; local data was retained",
            );
          break;
        }
        bytes += size;
        changes.push(change);
        selected.push(row);
      }
      const batch = makeBatch(id, parents, changes, actor);
      db.prepare("INSERT INTO sync_batches(id,body_json) VALUES(?,?)").run(
        batch.id,
        canonical(batch),
      );
      for (const row of selected)
        db.prepare(
          "DELETE FROM sync_journal WHERE record_key=? AND seq<=?",
        ).run(row.record_key, row.seq);
      db.prepare("UPDATE sync_state SET frontier_json=? WHERE singleton=1").run(
        canonical([batch.id]),
      );
      db.prepare(
        "UPDATE sync_actor SET next_sequence=next_sequence+1 WHERE singleton=1",
      ).run();
      return batch;
    })
    .immediate();
}

export function queuedBatches(db: Database) {
  return (
    db
      .prepare(
        "SELECT body_json,remote_id,envelope_json,uploaded FROM sync_batches WHERE is_local=1 AND uploaded=0 ORDER BY seq",
      )
      .all() as {
      body_json: string;
      remote_id: string | null;
      envelope_json: string | null;
      uploaded: number;
    }[]
  ).map((row) => ({
    batch: validateBatch(JSON.parse(row.body_json)),
    remoteId: row.remote_id,
    envelope: row.envelope_json,
    uploaded: row.uploaded === 1,
  }));
}

export function retainUpload(
  db: Database,
  id: string,
  remoteId: string,
  envelope: string,
) {
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(remoteId))
    throw new Error("Sync: invalid remote file ID");
  db.transaction(() => {
    const old = db
      .prepare(
        "SELECT body_json,remote_id,envelope_json FROM sync_batches WHERE id=? AND is_local=1",
      )
      .get(id) as
      | {
          body_json: string;
          remote_id: string | null;
          envelope_json: string | null;
        }
      | undefined;
    if (!old) throw new Error("Sync: queued batch was not found");
    if (
      (old.remote_id !== null && old.remote_id !== remoteId) ||
      (old.envelope_json !== null && old.envelope_json !== envelope)
    )
      throw new Error("Sync: immutable upload retry differs");
    const raw = JSON.parse(envelope),
      batch = validateBatch(JSON.parse(old.body_json));
    if (canonical(raw) !== envelope)
      throw new Error("Sync: envelope must be canonical");
    if (
      raw.batchId !== id ||
      raw.datasetId !== batch.datasetId ||
      raw.generationId !== batch.generationId
    )
      throw new Error("Sync: upload envelope identity differs");
    db.prepare(
      "UPDATE sync_batches SET remote_id=?,envelope_json=? WHERE id=?",
    ).run(remoteId, envelope, id);
  }).immediate();
}

export function markUploaded(db: Database, id: string) {
  const result = db
    .prepare(
      "UPDATE sync_batches SET uploaded=1 WHERE id=? AND remote_id IS NOT NULL AND envelope_json IS NOT NULL",
    )
    .run(id);
  if (!result.changes)
    throw new Error("Sync: upload has no retained identity and bytes");
}

export function blockReplica(
  db: Database,
  reason: string,
  details: unknown,
  frontier: string[],
) {
  const s = state(db);
  if (!s.enrolled) throw new Error("Sync replica is not enrolled");
  makeBatch(
    { datasetId: s.dataset_id!, generationId: s.generation_id! },
    frontier,
    [],
  );
  if (!reason.trim()) throw new Error("Sync conflict needs a reason");
  db.prepare(
    "UPDATE sync_state SET blocked=1,reason=?,details_json=?,frontier_json=? WHERE singleton=1",
  ).run(reason, canonical(details), canonical(frontier));
}
