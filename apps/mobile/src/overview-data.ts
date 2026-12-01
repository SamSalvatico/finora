import type { WealthPoint } from '@financial-life/domain/contracts';

export type HistoryPeriod = '1M' | '3M' | '6M' | '1Y' | 'All';
export const historyFields = ['total', 'investmentValue', 'cashValue'] as const;
export type HistoryField = typeof historyFields[number];
type PlotPoint = { index: number; value: number };

export function historyStart(to: string, period: HistoryPeriod, earliest: string | null): string | null {
  if (earliest === null || earliest > to) return null;
  if (period === 'All') return earliest;
  const date = new Date(to + 'T00:00:00Z');
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - ({ '1M': 1, '3M': 3, '6M': 6, '1Y': 12 }[period]));
  const last = new Date(date);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  date.setUTCDate(Math.min(day, last.getUTCDate()));
  return [earliest, date.toISOString().slice(0, 10)].sort()[1];
}

export function historyPlot(points: readonly WealthPoint[]) {
  const series: Record<HistoryField, PlotPoint[][]> = { total: [], investmentValue: [], cashValue: [] };
  let min = 0, max = 0;
  for (const field of historyFields) {
    let segment: PlotPoint[] = [];
    points.forEach((point, index) => {
      // Only chart coordinates use floating point. Displayed amounts retain their exact report strings.
      const value = point[field] === null ? NaN : Number(point[field]);
      if (!Number.isFinite(value)) { segment = []; return; }
      if (!segment.length) series[field].push(segment);
      segment.push({ index, value });
      min = Math.min(min, value);
      max = Math.max(max, value);
    });
  }
  return { min, max: max === min ? min + 1 : max, series };
}
