import type { Database } from './database.ts';
import { migrate } from './migrate.ts';
/** Structural types keep the shared package independent of native imports. */
export interface ExpoSQLite {
  execSync(sql: string): void;
  getAllSync<T>(sql: string, ...params: any[]): T[];
  prepareSync(sql: string): {
    executeSync(...params: any[]): {getAllSync(): unknown[]; getFirstSync(): unknown; changes: number};
    finalizeSync(): void;
  };
  closeSync(): void;
}
export function adaptExpoDatabase(native: ExpoSQLite): Database {
  let depth = 0, sequence = 0;
  const db: Database = {
    exec: sql => native.execSync(sql),
    pragma(sql, options) {
      const rows = native.getAllSync<Record<string, unknown>>('PRAGMA ' + sql);
      return options?.simple ? rows[0] && Object.values(rows[0])[0] : rows;
    },
    prepare(sql) {
      // Statements are short lived. Always finalize, including execute/read failures.
      function use<T>(parameters: any[], read: (result: ReturnType<ReturnType<ExpoSQLite['prepareSync']>['executeSync']>) => T): T {
        const statement = native.prepareSync(sql);
        try { return read(statement.executeSync(...parameters)); }
        finally { statement.finalizeSync(); }
      }
      return {
        all: (...params) => use(params, r => r.getAllSync()),
        get: (...params) => use(params, r => r.getFirstSync() ?? undefined),
        run: (...params) => use(params, r => ({changes:r.changes})),
      };
    },
    transaction<T>(operation: () => T) {
      function execute(immediate: boolean): T {
        const nested = depth > 0, savepoint = `financial_${++sequence}`;
        native.execSync(nested ? `SAVEPOINT ${savepoint}` : immediate ? 'BEGIN IMMEDIATE' : 'BEGIN');
        depth++;
        try {
          const value = operation();
          if (value && typeof (value as any).then === 'function') throw new Error('SQLite transactions must be synchronous');
          native.execSync(nested ? `RELEASE ${savepoint}` : 'COMMIT');
          return value;
        } catch (error) {
          native.execSync(nested ? `ROLLBACK TO ${savepoint}; RELEASE ${savepoint}` : 'ROLLBACK');
          throw error;
        } finally { depth--; }
      }
      return Object.assign(() => execute(false), {immediate: () => execute(true)});
    },
    close: () => native.closeSync(),
  };
  return db;
}
export function openExpoDatabase(openNative: (name: string) => ExpoSQLite, name: string): Database {
  const db = adaptExpoDatabase(openNative(name));
  try {
    db.pragma('foreign_keys = ON');
    db.pragma('journal_mode = WAL');
    db.pragma('synchronous = FULL');
    migrate(db);
    return db;
  } catch(error) { db.close(); throw error; }
}
