import Database from "better-sqlite3";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

type Migration = { version: number; sql: string };
const initial: Migration[] = [
  {
    version: 1,
    sql: readFileSync(
      new URL("../../migrations/001-initial.sql", import.meta.url),
      "utf8",
    ),
  },
  { version: 2, sql: readFileSync(new URL("../../migrations/002-transaction-references.sql", import.meta.url), "utf8") },
  { version: 3, sql: readFileSync(new URL("../../migrations/003-import-receipts.sql", import.meta.url), "utf8") },
  { version: 4, sql: readFileSync(new URL("../../migrations/004-account-cash.sql", import.meta.url), "utf8") },
  { version: 5, sql: readFileSync(new URL("../../migrations/005-instrument-classification.sql", import.meta.url), "utf8") },
  { version: 6, sql: readFileSync(new URL("../../migrations/006-instrument-broker.sql", import.meta.url), "utf8") },
  { version: 7, sql: readFileSync(new URL("../../migrations/007-eodhd.sql", import.meta.url), "utf8") },
  { version: 8, sql: readFileSync(new URL("../../migrations/008-cash-adjustments.sql", import.meta.url), "utf8") },
  { version: 9, sql: readFileSync(new URL("../../migrations/009-income.sql", import.meta.url), "utf8") },
  { version: 10, sql: readFileSync(new URL("../../migrations/010-allocation-targets.sql", import.meta.url), "utf8") },
  { version: 11, sql: readFileSync(new URL("../../migrations/011-bond-calendar.sql", import.meta.url), "utf8") },
  { version: 12, sql: readFileSync(new URL("../../migrations/012-monthly-reviews.sql", import.meta.url), "utf8") },
  { version: 13, sql: readFileSync(new URL("../../migrations/013-backup-restore.sql", import.meta.url), "utf8") },
];
export function migrate(db: Database.Database, migrations = initial) {
  for (const migration of migrations) {
    if (
      (db.pragma("user_version", { simple: true }) as number) >=
      migration.version
    )
      continue;
    db.transaction(() => {
      db.exec(migration.sql);
      db.pragma(`user_version = ${migration.version}`);
    })();
  }
}
export function openDatabase(path: string): Database.Database {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  try {
    db.pragma("foreign_keys = ON");
    migrate(db);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
