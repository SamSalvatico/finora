import type { Database } from "@financial-life/data/database";
import type { PortableBackup } from "@financial-life/data/backups";
import {
  checksum,
  portableTables,
} from "@financial-life/data/portable/backups";
import { canonical, groupRecords, locator } from "./protocol.ts";

export function initializeSupport(db: Database) {
  db.exec(`CREATE TABLE IF NOT EXISTS sync_properties(name TEXT PRIMARY KEY,value_json TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS sync_documents(seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT NOT NULL UNIQUE,kind TEXT NOT NULL,body_json TEXT NOT NULL,remote_id TEXT,envelope_json TEXT,uploaded INTEGER NOT NULL DEFAULT 0 CHECK(uploaded IN(0,1))) STRICT;
 CREATE TABLE IF NOT EXISTS sync_recoveries(id TEXT PRIMARY KEY,created_at TEXT NOT NULL,backup_json TEXT NOT NULL,replica_json TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS sync_remote_files(id TEXT PRIMARY KEY,name TEXT NOT NULL,version TEXT,checksum TEXT,wire_json TEXT NOT NULL) STRICT;`);
}
export function property<T>(db: Database, name: string): T | undefined {
  const row = db
    .prepare("SELECT value_json FROM sync_properties WHERE name=?")
    .get(name) as { value_json: string } | undefined;
  return row ? (JSON.parse(row.value_json) as T) : undefined;
}
export function putProperty(db: Database, name: string, value: unknown) {
  const json = canonical(value);
  if (typeof json !== "string") throw new Error("Sync: invalid property");
  db.prepare(
    "INSERT INTO sync_properties VALUES(?,?) ON CONFLICT(name) DO UPDATE SET value_json=excluded.value_json",
  ).run(name, json);
}
export function deleteProperty(db: Database, name: string) {
  db.prepare("DELETE FROM sync_properties WHERE name=?").run(name);
}
export function emptyBackup(template: PortableBackup): PortableBackup {
  const b = {
    ...template,
    data: Object.fromEntries(portableTables.map((t) => [t, []])),
    checksum: "",
  };
  b.checksum = checksum(b);
  return b;
}
export function seedJournal(db: Database, backup: PortableBackup) {
  for (const change of groupRecords(backup.data))
    db.prepare(
      "INSERT INTO sync_journal(record_key,change_json) VALUES(?,?)",
    ).run(locator(change), canonical(change));
}
