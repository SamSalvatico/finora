import type { Database } from "@financial-life/data/database";
import { replicaStatus } from "./local.ts";
/** Derive a consistent review in a synchronous savepoint, then discard all derived writes. */
export function readDuringConflict<T>(db: Database, read: () => T): T {
  if (!replicaStatus(db).blocked) return read();
  const staged = { value: undefined as T };
  try {
    db.transaction(() => {
      db.prepare("UPDATE sync_state SET suppress=1 WHERE singleton=1").run();
      staged.value = read();
      throw staged;
    }).immediate();
  } catch (error) {
    if (error !== staged) throw error;
  }
  return staged.value;
}
