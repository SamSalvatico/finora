import type { Database } from "@financial-life/data/database";
import type { PortableBackup } from "@financial-life/data/backups";
import { randomUUID } from "@financial-life/data/portable/crypto";
import { canonical, validateBatch } from "./protocol.ts";
import type { Batch } from "./protocol.ts";
import { validateDocument } from "./generations.ts";
import type { SyncDocument } from "./generations.ts";

export type BatchWire = { batch: Batch; remoteId: string; wire: string };
export type DocumentWire = {
  document: SyncDocument;
  remoteId: string;
  wire: string;
};
export function allBatches(db: Database, generation: string): Batch[] {
  return (
    db.prepare("SELECT body_json FROM sync_batches ORDER BY seq").all() as {
      body_json: string;
    }[]
  )
    .map((r) => validateBatch(JSON.parse(r.body_json)))
    .filter((b) => b.generationId === generation);
}
export function allDocuments(db: Database): SyncDocument[] {
  return (
    db.prepare("SELECT body_json FROM sync_documents ORDER BY seq").all() as {
      body_json: string;
    }[]
  ).map((r) => validateDocument(JSON.parse(r.body_json)));
}
export function stageDocument(db: Database, document: SyncDocument) {
  const body = canonical(validateDocument(document)),
    old = db
      .prepare("SELECT body_json FROM sync_documents WHERE id=?")
      .get(document.id) as { body_json: string } | undefined;
  if (old && old.body_json !== body)
    throw new Error("Sync: document identity was reused");
  db.prepare(
    "INSERT OR IGNORE INTO sync_documents(id,kind,body_json) VALUES(?,?,?)",
  ).run(document.id, document.kind, body);
}
export function ingest(
  db: Database,
  batches: BatchWire[],
  documents: DocumentWire[],
) {
  db.transaction(() => {
    for (const item of batches) {
      const b = validateBatch(item.batch),
        body = canonical(b),
        old = db
          .prepare(
            "SELECT body_json,envelope_json,remote_id FROM sync_batches WHERE id=?",
          )
          .get(b.id) as
          | {
              body_json: string;
              envelope_json: string | null;
              remote_id: string | null;
            }
          | undefined;
      if (
        old &&
        (old.body_json !== body ||
          (old.envelope_json !== null && old.envelope_json !== item.wire))
      )
        throw new Error("Sync: same batch has different immutable bytes");
      if (!old)
        db.prepare(
          "INSERT INTO sync_batches(id,body_json,remote_id,envelope_json,uploaded,is_local) VALUES(?,?,?,?,1,0)",
        ).run(b.id, body, item.remoteId, item.wire);
      else if (old.remote_id === item.remoteId)
        db.prepare("UPDATE sync_batches SET uploaded=1 WHERE id=?").run(b.id);
    }
    for (const item of documents) {
      stageDocument(db, item.document);
      const old = db
        .prepare("SELECT envelope_json FROM sync_documents WHERE id=?")
        .get(item.document.id) as { envelope_json: string | null };
      if (old.envelope_json !== null && old.envelope_json !== item.wire)
        throw new Error("Sync: same document has different immutable bytes");
      db.prepare(
        "UPDATE sync_documents SET remote_id=?,envelope_json=?,uploaded=1 WHERE id=?",
      ).run(item.remoteId, item.wire, item.document.id);
    }
  }).immediate();
}
export function recoveryCopies(db: Database) {
  return (
    db
      .prepare(
        "SELECT id,created_at,backup_json FROM sync_recoveries ORDER BY created_at,id",
      )
      .all() as { id: string; created_at: string; backup_json: string }[]
  ).map((r) => ({
    id: r.id,
    createdAt: r.created_at,
    counts: Object.fromEntries(
      Object.entries((JSON.parse(r.backup_json) as PortableBackup).data).map(
        ([table, rows]) => [table, rows.length],
      ),
    ),
  }));
}
export function archiveReplica(db: Database, backup: PortableBackup) {
  const enrolled = (
    db.prepare("SELECT enrolled FROM sync_state WHERE singleton=1").get() as {
      enrolled: number;
    }
  ).enrolled;
  if (!enrolled && Object.values(backup.data).every((rows) => !rows.length))
    return;
  const replica = {
    state: db.prepare("SELECT * FROM sync_state").all(),
    journal: db.prepare("SELECT * FROM sync_journal").all(),
    batches: db.prepare("SELECT * FROM sync_batches").all(),
    documents: db.prepare("SELECT * FROM sync_documents").all(),
  };
  db.prepare("INSERT INTO sync_recoveries VALUES(?,?,?,?)").run(
    randomUUID(),
    new Date().toISOString(),
    canonical(backup),
    canonical(replica),
  );
}
export function resetReplicaState(db: Database) {
  db.prepare(
    "UPDATE sync_state SET enrolled=0,dataset_id=NULL,generation_id=NULL,baseline_json=NULL,frontier_json='[]',blocked=0,reason=NULL,details_json=NULL,suppress=0 WHERE singleton=1",
  ).run();
  db.exec(
    "DELETE FROM sync_journal; DELETE FROM sync_batches; DELETE FROM sync_documents; DELETE FROM sync_properties WHERE name <> 'automaticSync'",
  );
}
