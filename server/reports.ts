import type Database from "better-sqlite3";
import type {
  ReportFilter,
  HoldingsReport,
  Holding,
  CashValuation,
  WealthPoint,
  PeriodComparison,
} from "../shared/contracts.ts";
import { DomainError } from "../shared/contracts.ts";
import { parseDate } from "../shared/input.ts";
import { listRecords } from "./records.ts";
import { Decimal, replayHolding } from "./finance.ts";
function reportDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new DomainError("Use an ISO report date");
  return parseDate(value, true);
}
function range(from: string, to: string) {
  reportDate(from);
  reportDate(to);
  if (from > to)
    throw new DomainError("The end date must be on or after the start date");
}
export function holdingsAt(
  db: Database.Database,
  date: string,
  filter: ReportFilter,
): HoldingsReport {
  reportDate(date);
  const accounts = listRecords(db, "accounts").filter(
    (a) =>
      (!filter.accountIds?.length || filter.accountIds.includes(a.id)) &&
      (!a.trackingStart || a.trackingStart <= date) &&
      (!a.trackingEnd || a.trackingEnd >= date),
  );
  const instruments = listRecords(db, "instruments").filter(
    (i) =>
      !filter.assetTypes?.length || filter.assetTypes.includes(i.assetType),
  );
  const transactions = listRecords(db, "transactions").filter(
    (t) => t.date <= date,
  );
  const prices = listRecords(db, "prices").filter((p) => p.date <= date);
  const snapshots = listRecords(db, "cash").filter((p) => p.date <= date);
  const holdings: Holding[] = [],
    cash: CashValuation[] = [],
    missing: string[] = [],
    sources: WealthPoint["sources"] = [];
  let investment = new Decimal(0),
    cashTotal = new Decimal(0),
    cost = new Decimal(0);
  let investmentComplete = true,
    cashComplete = true;
  for (const account of accounts) {
    for (const instrument of instruments) {
      const events = transactions.filter(
        (t) => t.accountId === account.id && t.instrumentId === instrument.id,
      );
      if (!events.length) continue;
      const holding = replayHolding(events, instrument.quotation, date);
      const price = prices.findLast((p) => p.instrumentId === instrument.id);
      const value = new Decimal(holding.quantity).isZero()
        ? "0"
        : price
          ? new Decimal(holding.quantity)
              .times(price.quote)
              .div(instrument.quotation === "percentage" ? 100 : 1)
              .toString()
          : null;
      const pnl =
        value === null
          ? null
          : new Decimal(value).minus(holding.remainingCost).toString();
      holdings.push({
        ...holding,
        accountId: account.id,
        accountName: account.name,
        instrumentId: instrument.id,
        instrumentName: instrument.name,
        assetType: instrument.assetType,
        quotation: instrument.quotation,
        value,
        unrealizedProfitLoss: pnl,
        priceDate: price?.date ?? null,
        quote: price?.quote ?? null,
      });
      cost = cost.plus(holding.remainingCost);
      if (value === null) {
        investmentComplete = false;
        missing.push(`Missing price: ${instrument.name} in ${account.name}`);
      } else investment = investment.plus(value);
      if (!new Decimal(holding.quantity).isZero())
        sources.push({
          component: `${account.name} · ${instrument.name}`,
          date: price?.date ?? null,
        });
    }
    if (filter.includeCash) {
      const snapshot = snapshots.findLast((s) => s.accountId === account.id);
      cash.push({
        accountId: account.id,
        accountName: account.name,
        value: snapshot?.balance ?? null,
        sourceDate: snapshot?.date ?? null,
      });
      sources.push({
        component: `${account.name} · Cash`,
        date: snapshot?.date ?? null,
      });
      if (!snapshot) {
        cashComplete = false;
        missing.push(`Missing cash snapshot: ${account.name}`);
      } else cashTotal = cashTotal.plus(snapshot.balance);
    }
  }
  const complete = investmentComplete && cashComplete,
    knownSubtotal = investment.plus(cashTotal).toString();
  return {
    date,
    holdings,
    cash,
    complete,
    total: complete ? knownSubtotal : null,
    knownSubtotal,
    investmentValue: investmentComplete ? investment.toString() : null,
    cashValue: cashComplete ? cashTotal.toString() : null,
    purchaseCost: cost.toString(),
    unrealizedProfitLoss: investmentComplete
      ? investment.minus(cost).toString()
      : null,
    sources,
    missing,
  };
}
export function wealthSeries(
  db: Database.Database,
  from: string,
  to: string,
  filter: ReportFilter,
): WealthPoint[] {
  range(from, to);
  const points: WealthPoint[] = [];
  const cursor = new Date(from + "T00:00:00Z");
  while (cursor.toISOString().slice(0, 10) <= to) {
    const { holdings, cash, purchaseCost, unrealizedProfitLoss, ...point } =
      holdingsAt(db, cursor.toISOString().slice(0, 10), filter);
    points.push(point);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (point.date === to) break;
  }
  return points;
}
export function comparePeriod(
  db: Database.Database,
  from: string,
  to: string,
  filter: ReportFilter,
): PeriodComparison {
  range(from, to);
  const start = holdingsAt(db, from, filter),
    end = holdingsAt(db, to, filter);
  const complete = start.total !== null && end.total !== null;
  const absolute = complete
    ? new Decimal(end.total!).minus(start.total!)
    : null;
  const zero = complete && new Decimal(start.total!).isZero();
  return {
    from,
    to,
    startingValue: start.total,
    endingValue: end.total,
    absoluteChange: absolute?.toString() ?? null,
    percentageChange:
      absolute && !zero
        ? absolute.div(start.total!).times(100).toString()
        : null,
    reason: !complete
      ? "Incomplete endpoint observations"
      : zero
        ? "Starting value is zero"
        : null,
  };
}
