import { DomainError } from '@financial-life/domain/contracts';
import { readFileSync } from 'node:fs';
import { openDatabase } from './db.ts';
import { createBackupService } from '../portable/backups.ts';
import type { BackupConfiguration } from '../backups.ts';
export { checksum, portableTables, datasetGeneration } from '../portable/backups.ts';
const version = JSON.parse(readFileSync(new URL('../../../../package.json', import.meta.url), 'utf8')).version as string;
export const { validateBackup, createBackup, previewRestore, backupStatus, restoreBackup } = createBackupService(() => openDatabase(':memory:'), version);
export function destinationConfiguration(value: unknown): BackupConfiguration {
  const c = value as BackupConfiguration;
  const result = { staleDays: c?.staleDays, priceDateGapDays: Number(process.env.EODHD_MIN_PRICE_DATE_GAP_DAYS ?? '7') };
  if (!Number.isSafeInteger(result.staleDays) || result.staleDays < 0 || !Number.isSafeInteger(result.priceDateGapDays) || result.priceDateGapDays < 0) throw new DomainError('Backup: invalid nonnegative count',422,undefined,'invalid_backup');
  return result;
}
