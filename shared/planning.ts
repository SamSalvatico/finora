import { Decimal as BaseDecimal } from "decimal.js";
import { DomainError, exposureLabels } from "./contracts.ts";
import type { Exposure, Holding } from "./contracts.ts";

export const planningExposures = Object.keys(exposureLabels) as Exposure[];
export type AllocationTargets = Record<Exposure, string>;
export type PlanningConfiguration = { accountIds: string[]; targets: AllocationTargets };
export type AllocationRow = {
  exposure: Exposure;
  currentValue: string | null;
  currentWeight: string | null;
  targetWeight: string;
  contribution: string | null;
  projectedValue: string | null;
  projectedWeight: string | null;
  deviationValue: string | null;
  deviationPoints: string | null;
};
export type AllocationComparison = {
  complete: boolean;
  currentTotal: string | null;
  projectedTotal: string | null;
  rows: AllocationRow[];
};
export type ContributionPlan = AllocationComparison & {
  configuration: PlanningConfiguration | null;
  date: string;
  contribution: string;
  knownSubtotal: string;
  blockers: string[];
  holdings: Holding[];
};

function nonnegativeAmount(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length > 1000 || !/^\d+(?:\.\d{1,2})?$/.test(value))
    throw new DomainError(`${name} must be nonnegative with up to two decimal places`);
  return value;
}
export function validateContribution(value: unknown): string {
  return nonnegativeAmount(value, "Contribution");
}
export function validateTargets(value: unknown): AllocationTargets {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new DomainError("Enter target percentages");
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some(key => !planningExposures.includes(key as Exposure))) throw new DomainError("Use the existing exposure categories");
  const targets = {} as AllocationTargets;
  let total = 0n;
  for (const exposure of planningExposures) {
    const amount = nonnegativeAmount(input[exposure] ?? "0", exposureLabels[exposure] + " target");
    const [whole, fraction = ""] = amount.split(".");
    const hundredths = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
    if (hundredths > 10000n) throw new DomainError("Each target must be between 0 and 100%");
    total += hundredths;
    targets[exposure] = new BaseDecimal(amount).toString();
  }
  if (total !== 10000n) throw new DomainError("Targets must total exactly 100%. Correct the percentages before saving.");
  return targets;
}

export function calculateAllocation(
  values: Partial<Record<Exposure, string | null>>,
  targets: AllocationTargets,
  contribution: string,
): AllocationComparison {
  validateContribution(contribution);
  validateTargets(targets);
  // Preserve every input digit in sums and products. Only ratios can repeat.
  const precision = Math.max(80, ...Object.values(values).map(value => (value?.length ?? 0) * 2 + 20), contribution.length * 2 + 20);
  const Decimal = BaseDecimal.clone({ precision, toExpNeg: -10000, toExpPos: 10000 });
  const current = planningExposures.map(exposure => values[exposure] === null ? null : new Decimal(values[exposure] ?? "0"));
  const complete = current.every(value => value !== null && value.isFinite() && !value.isNegative());
  const total = complete ? current.reduce<BaseDecimal>((sum, value) => sum.plus(value!), new Decimal(0)) : null;
  const projected = total?.plus(contribution) ?? null;
  const targetValues = planningExposures.map(exposure => projected?.times(targets[exposure]).div(100) ?? null);
  const shortfalls = current.map((value, index) => complete ? Decimal.max(targetValues[index]!.minus(value!), 0) : new Decimal(0));
  const scale = Math.max(0, ...shortfalls.map(value => value.decimalPlaces()));
  const units = shortfalls.map(value => BigInt(value.toFixed(scale).replace(".", "")));
  const shortfallTotal = units.reduce((sum, value) => sum + value, 0n);
  const cents = BigInt(new Decimal(contribution).times(100).toFixed(0));
  const budgets = units.map(value => shortfallTotal ? cents * value / shortfallTotal : 0n);
  if (complete && cents > 0n) {
    let remaining = cents - budgets.reduce((sum, value) => sum + value, 0n);
    const order = units.map((value, index) => ({ index, remainder: cents * value % shortfallTotal }))
      .sort((a, b) => a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1);
    for (const { index } of order) {
      if (remaining === 0n) break;
      budgets[index]++;
      remaining--;
    }
  }
  return {
    complete, currentTotal: total?.toString() ?? null, projectedTotal: projected?.toString() ?? null,
    rows: planningExposures.map((exposure, index) => {
      const amount = new Decimal(budgets[index].toString()).div(100);
      const next = complete ? current[index]!.plus(amount) : null;
      const weight = next && projected!.gt(0) ? next.div(projected!).times(100) : null;
      return {
        exposure, currentValue: current[index]?.toString() ?? null,
        currentWeight: complete && total!.gt(0) ? current[index]!.div(total!).times(100).toString() : null,
        targetWeight: targets[exposure], contribution: complete ? amount.toFixed(2) : null,
        projectedValue: next?.toString() ?? null, projectedWeight: weight?.toString() ?? null,
        deviationValue: next?.minus(targetValues[index]!).toString() ?? null,
        deviationPoints: weight?.minus(targets[exposure]).toString() ?? null,
      };
    }),
  };
}
