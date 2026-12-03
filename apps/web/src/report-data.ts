import { Decimal as BaseDecimal } from "decimal.js";
import { exposureLabels } from "@financial-life/domain/contracts";
import type { HoldingsReport } from "@financial-life/domain/contracts";

const Decimal = BaseDecimal.clone({ precision: 40, rounding: BaseDecimal.ROUND_HALF_UP, toExpNeg: -100000, toExpPos: 100000 });
export { allocationGroups } from "@financial-life/domain/allocation";
export type { AllocationGrouping, AllocationGroup } from "@financial-life/domain/allocation";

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

export type RangePreset = "6months" | "12months" | "month" | "year";
export function reportRange(preset: RangePreset, today: Date): { from: string; to: string } {
  const year = today.getFullYear(), month = today.getMonth(), day = today.getDate();
  const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const priorMonth = month - (preset === "6months" ? 6 : 12);
  const start = preset === "month" ? new Date(year, month, 1)
    : preset === "year" ? new Date(year, 0, 1)
    : new Date(year, priorMonth, Math.min(day, new Date(year, priorMonth + 1, 0).getDate()));
  return { from: iso(start), to: iso(today) };
}
