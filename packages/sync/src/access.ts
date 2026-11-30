import type { Database } from "@financial-life/data/database";
import { replicaStatus } from "./local.ts";
const operations = new WeakMap<Database, { writes: number; sync: boolean }>();
function state(db: Database) {
  let s = operations.get(db);
  if (!s) {
    s = { writes: 0, sync: false };
    operations.set(db, s);
  }
  return s;
}
export function assertFinancialWrite(db: Database) {
  if (replicaStatus(db).blocked)
    throw new Error(
      "Financial data is read-only until sync conflicts are resolved",
    );
  if (state(db).sync)
    throw new Error("Wait for the current sync operation before editing");
}
export async function withFinancialWrite<T>(
  db: Database,
  write: () => T | Promise<T>,
): Promise<T> {
  assertFinancialWrite(db);
  const s = state(db);
  s.writes++;
  try {
    return await write();
  } finally {
    s.writes--;
  }
}
export async function withSyncExchange<T>(
  db: Database,
  exchange: () => Promise<T>,
): Promise<T> {
  const s = state(db);
  if (s.writes || s.sync)
    throw new Error(
      "Another operation is pending. Wait for it to finish, then synchronize.",
    );
  s.sync = true;
  try {
    return await exchange();
  } finally {
    s.sync = false;
  }
}
