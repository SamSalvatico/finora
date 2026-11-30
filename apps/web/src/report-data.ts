import { Decimal as BaseDecimal } from "decimal.js";
import { exposureLabels } from "@financial-life/domain/contracts";
import type { HoldingsReport } from "@financial-life/domain/contracts";

const Decimal = BaseDecimal.clone({ precision: 40, rounding: BaseDecimal.ROUND_HALF_UP, toExpNeg: -100000, toExpPos: 100000 });
export type AllocationGrouping = "exposure" | "assetType" | "account" | "instrument";
export type AllocationGroup = {
  id: string;
  label: string;
  value: string | null;
  knownSubtotal: string;
  percentage: string | null;
};

export function allocationGroups(report: HoldingsReport, grouping: AllocationGrouping): AllocationGroup[] {
  const items = report.holdings.filter(h => !new Decimal(h.quantity).isZero()).map(h => ({
    id: grouping === "account" ? h.accountId : grouping === "instrument" ? h.instrumentId : h[grouping],
    label: grouping === "account" ? h.accountName : grouping === "instrument" ? h.instrumentName : grouping === "exposure" ? exposureLabels[h.exposure] : h.assetType.toUpperCase(),
    value: h.value,
  }));
  for (const cash of report.cash) items.push({
    id: grouping === "account" ? cash.accountId : "cash",
    label: grouping === "account" ? cash.accountName : "Cash",
    value: cash.value,
  });
  const percentages = report.complete && report.total !== null && new Decimal(report.total).gt(0)
    && items.every(item => item.value !== null && !new Decimal(item.value).isNegative());
  const groups = new Map<string, AllocationGroup>();
  for (const item of items) {
    const group = groups.get(item.id) ?? { id: item.id, label: item.label, value: "0", knownSubtotal: "0", percentage: null };
    if (item.value === null) group.value = null;
    else {
      group.knownSubtotal = new Decimal(group.knownSubtotal).plus(item.value).toString();
      if (group.value !== null) group.value = group.knownSubtotal;
    }
    groups.set(item.id, group);
  }
  return [...groups.values()].map(group => ({
    ...group,
    percentage: percentages ? new Decimal(group.value!).div(report.total!).times(100).toString() : null,
  })).sort((a, b) => new Decimal(b.knownSubtotal).comparedTo(a.knownSubtotal) || a.label.localeCompare(b.label));
}

export type InstrumentProfitLoss = {
  instrumentId: string;
  instrumentName: string;
  remainingCost: string;
  unrealizedProfitLoss: string | null;
  knownProfitLoss: string;
};

export function instrumentProfitLoss(report: HoldingsReport): InstrumentProfitLoss[] {
  const groups = new Map<string, InstrumentProfitLoss>();
  for (const holding of report.holdings) {
    if (new Decimal(holding.quantity).isZero()) continue;
    const group = groups.get(holding.instrumentId) ?? {
      instrumentId: holding.instrumentId, instrumentName: holding.instrumentName,
      remainingCost: "0", unrealizedProfitLoss: "0", knownProfitLoss: "0",
    };
    group.remainingCost = new Decimal(group.remainingCost).plus(holding.remainingCost).toString();
    if (holding.unrealizedProfitLoss === null) group.unrealizedProfitLoss = null;
    else {
      group.knownProfitLoss = new Decimal(group.knownProfitLoss).plus(holding.unrealizedProfitLoss).toString();
      if (group.unrealizedProfitLoss !== null) group.unrealizedProfitLoss = group.knownProfitLoss;
    }
    groups.set(holding.instrumentId, group);
  }
  return [...groups.values()].sort((a, b) => new Decimal(b.knownProfitLoss).abs().comparedTo(new Decimal(a.knownProfitLoss).abs()) || a.instrumentName.localeCompare(b.instrumentName));
}

export type RangePreset = "12months" | "month" | "year";
export function reportRange(preset: RangePreset, today: Date): { from: string; to: string } {
  const year = today.getFullYear(), month = today.getMonth(), day = today.getDate();
  const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const start = preset === "month" ? new Date(year, month, 1)
    : preset === "year" ? new Date(year, 0, 1)
    : new Date(year - 1, month, Math.min(day, new Date(year - 1, month + 1, 0).getDate()));
  return { from: iso(start), to: iso(today) };
}
