import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import { openExpoDatabase } from '@financial-life/data/expo';
import { configureRandomUUID } from '@financial-life/data/portable/crypto';
import { createBackupService } from '@financial-life/data/portable/backups';
import type { Database } from '@financial-life/data/database';
import type { BackupConfiguration } from '@financial-life/data/backups';
configureRandomUUID(Crypto.randomUUID);
export const openLocalDatabase = (name: string): Database => openExpoDatabase(SQLite.openDatabaseSync, name);
export const backups = createBackupService(() => openLocalDatabase(':memory:'), '0.1.0');
export function readConfiguration(db: Database): BackupConfiguration {
  // Settings are device-local; backup format 1 keeps destination configuration on restore.
  db.exec('CREATE TABLE IF NOT EXISTS mobile_configuration(singleton INTEGER PRIMARY KEY CHECK(singleton=1),stale_days INTEGER NOT NULL,price_gap INTEGER NOT NULL)');
  const row=db.prepare('SELECT stale_days AS staleDays,price_gap AS priceDateGapDays FROM mobile_configuration WHERE singleton=1').get() as BackupConfiguration|undefined;
  return row ?? {staleDays:7,priceDateGapDays:7};
}
export function saveConfiguration(db: Database, config: BackupConfiguration) {
  for (const value of Object.values(config)) if (!Number.isSafeInteger(value) || value < 0) throw new Error('Use nonnegative whole numbers for day settings.');
  db.prepare('INSERT INTO mobile_configuration VALUES(1,?,?) ON CONFLICT(singleton) DO UPDATE SET stale_days=excluded.stale_days,price_gap=excluded.price_gap').run(config.staleDays,config.priceDateGapDays);
}
export function today() { const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
