import type { Database } from './database.ts';
import { migrations as initial } from './migrations.ts';
export function migrate(db: Database, migrations: readonly {version:number;sql:string}[] = initial) {
  const version = db.pragma('user_version', {simple:true}) as number;
  const latest = migrations.at(-1)?.version ?? 0;
  if (version > latest) throw new Error('This database uses a newer schema. Update the application before opening it.');
  for (const migration of migrations) {
    if (version >= migration.version) continue;
    db.transaction(() => {
      // Migration 15 replaces classification columns used by installed sync triggers.
      // Suspend instrument triggers during the copy so unchanged records keep their review status.
      const instrumentTriggers = migration.version === 15
        ? db.prepare("SELECT name,sql FROM sqlite_schema WHERE type='trigger' AND tbl_name='instruments'").all() as {name:string;sql:string}[]
        : [];
      for (const { name } of instrumentTriggers)
        db.exec('DROP TRIGGER "' + name.replaceAll('"', '""') + '"');
      db.exec(migration.sql);
      for (const { sql } of instrumentTriggers) db.exec(sql);
      db.pragma(`user_version = ${migration.version}`);
    }).immediate();
  }
}
