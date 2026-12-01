import { parseDate } from '@financial-life/domain/input';

export function dateForPicker(value: string, fallback = new Date()): Date {
  let iso: string;
  try { iso = parseDate(value, true); }
  catch { return new Date(fallback.getTime()); }
  const [year, month, day] = iso.split('-').map(Number);
  const selected = new Date(fallback.getTime());
  selected.setHours(12, 0, 0, 0);
  selected.setFullYear(year, month - 1, day);
  return selected;
}

export function dateFromPicker(date: Date): string {
  // A financial date is a local calendar day, not a UTC timestamp.
  return [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
