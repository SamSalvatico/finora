import type { WealthPoint } from '@financial-life/domain/contracts';

export type HistoryPeriod = '1M' | '3M' | '6M' | '1Y' | 'All';
export const historyFields = ['total', 'investmentValue', 'cashValue'] as const;
export type HistoryField = typeof historyFields[number];
type PlotPoint = { index: number; value: number };

export const allocationDonut = { size: 184, radius: 88, innerRadius: 60 };

export function donutExposureAt(slices: readonly { id: string; value: number }[], x: number, y: number): string | null {
  const dx = x - allocationDonut.size / 2, dy = y - allocationDonut.size / 2;
  const radius = Math.hypot(dx, dy);
  if (radius < allocationDonut.innerRadius || radius > allocationDonut.radius) return null;
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const angle = (Math.atan2(dy, dx) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI);
  let end = 0;
  for (const slice of slices) {
    end += slice.value / total * 2 * Math.PI;
    if (angle < end) return slice.id;
  }
  return null;
}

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
  // Only chart coordinates use floating point. Readouts keep the report's exact strings.
  const numeric = (value: string | null) => value === null || !Number.isFinite(Number(value)) ? null : Number(value);
  const data = points.map((point, index) => ({ index, total: numeric(point.total), investmentValue: numeric(point.investmentValue), cashValue: numeric(point.cashValue) }));
  const series: Record<HistoryField, PlotPoint[][]> = { total: [], investmentValue: [], cashValue: [] };
  let min = 0, max = 0;
  for (const field of historyFields) {
    let segment: PlotPoint[] = [];
    data.forEach((point, index) => {
      const value = point[field];
      if (value === null) { segment = []; return; }
      if (!segment.length) series[field].push(segment);
      segment.push({ index, value });
      min = Math.min(min, value);
      max = Math.max(max, value);
    });
  }
  return { data, min, max: max === min ? min + 1 : max, series };
}
