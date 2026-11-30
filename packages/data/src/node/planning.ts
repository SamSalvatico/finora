import type Database from "better-sqlite3";
import { DomainError } from "@financial-life/domain/contracts";
import type { Exposure } from "@financial-life/domain/contracts";
import { calculateAllocation, planningExposures, validateContribution, validateTargets } from "@financial-life/domain/planning";
import type { ContributionPlan, PlanningConfiguration } from "@financial-life/domain/planning";
import { parseDate } from "@financial-life/domain/input";
import { listRecords } from "./records.ts";
import { holdingsAt } from "./reports.ts";
import { Decimal } from "@financial-life/domain/finance";

export function planningConfiguration(db: Database.Database): PlanningConfiguration | null {
  const row = db.prepare("SELECT account_ids, targets FROM allocation_configuration WHERE singleton = 1").get() as { account_ids: string; targets: string } | undefined;
  return row ? { accountIds: JSON.parse(row.account_ids), targets: JSON.parse(row.targets) } : null;
}
export function savePlanningConfiguration(db: Database.Database, input: PlanningConfiguration): PlanningConfiguration {
  const targets = validateTargets(input.targets);
  const accounts = new Set(listRecords(db, "accounts").map(account => account.id));
  if (!Array.isArray(input.accountIds) || input.accountIds.length === 0 || new Set(input.accountIds).size !== input.accountIds.length || input.accountIds.some(id => !accounts.has(id)))
    throw new DomainError("Select at least one existing account. Review the account scope before saving.");
  const configuration = { accountIds: [...input.accountIds], targets };
  db.prepare("INSERT INTO allocation_configuration(singleton, account_ids, targets) VALUES(1, ?, ?) ON CONFLICT(singleton) DO UPDATE SET account_ids = excluded.account_ids, targets = excluded.targets")
    .run(JSON.stringify(configuration.accountIds), JSON.stringify(targets));
  return configuration;
}
export function contributionPlan(db: Database.Database, date: string, contribution: string): ContributionPlan {
  validateContribution(contribution);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new DomainError("Use an ISO valuation date");
  parseDate(date, true);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  if (date > today) throw new DomainError("The valuation date must be today or earlier");
  const configuration = planningConfiguration(db);
  const accounts = new Set(listRecords(db, "accounts").map(account => account.id));
  const blockers: string[] = [];
  if (!configuration) blockers.push("Save target percentages and select accounts before running a contribution plan.");
  else if (!configuration.accountIds.length || configuration.accountIds.some(id => !accounts.has(id)))
    blockers.push("A saved account is unavailable. Review and save the account scope before planning.");
  if (blockers.length) return {
    configuration, date, contribution, complete: false, currentTotal: null, projectedTotal: null, knownSubtotal: "0", blockers, holdings: [],
    rows: planningExposures.map(exposure => ({ exposure, currentValue: null, currentWeight: null, targetWeight: configuration?.targets[exposure] ?? "0", contribution: null, projectedValue: null, projectedWeight: null, deviationValue: null, deviationPoints: null })),
  };
  const report = holdingsAt(db, date, { accountIds: configuration!.accountIds, includeCash: false });
  const values: Partial<Record<Exposure, string | null>> = {};
  for (const holding of report.holdings) {
    const previous = values[holding.exposure] ?? "0";
    if (holding.value === null) {
      values[holding.exposure] = null;
      blockers.push(`Missing price: ${holding.instrumentName} in ${holding.accountName}. Add a price on or before ${date}.`);
    } else {
      if (new Decimal(holding.value).isNegative()) blockers.push(`Negative investment value: ${holding.instrumentName} in ${holding.accountName}. Correct the recorded value before planning.`);
      if (values[holding.exposure] !== null) values[holding.exposure] = new Decimal(previous).plus(holding.value).toString();
    }
  }
  const comparison = calculateAllocation(values, configuration!.targets, contribution);
  if (blockers.length) {
    comparison.complete = false;
    comparison.currentTotal = null;
    comparison.projectedTotal = null;
    comparison.rows = comparison.rows.map(row => ({ ...row, currentWeight: null, contribution: null, projectedValue: null, projectedWeight: null, deviationValue: null, deviationPoints: null }));
  }
  return { ...comparison, configuration, date, contribution, knownSubtotal: report.knownSubtotal, blockers, holdings: report.holdings };
}
