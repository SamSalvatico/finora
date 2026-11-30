import type { Database } from './database.ts';
import { migrations as initial } from './migrations.ts';
export function migrate(db: Database, migrations: readonly {version:number;sql:string}[] = initial) {
  const version = db.pragma('user_version', {simple:true}) as number;
  const latest = migrations.at(-1)?.version ?? 0;
  if (version > latest) throw new Error('This database uses a newer schema. Update the application before opening it.');
  for (const migration of migrations) {
    if (version >= migration.version) continue;
    db.transaction(() => {
      db.exec(migration.sql);
      db.pragma(`user_version = ${migration.version}`);
    }).immediate();
  }
}
