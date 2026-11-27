export function staleAfterDays(value: string | undefined): number {
  const days = value?.trim() ? Number(value) : 7;
  return Number.isSafeInteger(days) && days >= 0 ? days : 7;
}

export function isStale(date: string, days: number, now = new Date()): boolean {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return (today - Date.parse(date)) / 86_400_000 > days;
}

export function latestDates<T extends { date: string }>(
  rows: T[],
  id: (row: T) => string,
): Record<string, string> {
  const dates: Record<string, string> = {};
  for (const row of rows) {
    const key = id(row);
    if (!dates[key] || row.date > dates[key]) dates[key] = row.date;
  }
  return dates;
}
