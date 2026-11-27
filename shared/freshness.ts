import { Decimal as BaseDecimal } from "decimal.js";
import type { Transaction } from "./contracts.ts";

const Decimal = BaseDecimal.clone({ precision: 40 });

export function fullySoldInstruments(
  transactions: Pick<Transaction, "accountId" | "instrumentId" | "date" | "action" | "quantity">[],
  today: string,
): Set<string> {
  const balances = new Map<string, { instrumentId: string; quantity: BaseDecimal }>();
  for (const transaction of transactions) {
    if (transaction.date > today) continue;
    const { accountId, instrumentId, action, quantity } = transaction;
    const key = JSON.stringify([accountId, instrumentId]);
    const previous = balances.get(key)?.quantity ?? new Decimal(0);
    balances.set(key, {
      instrumentId,
      quantity: action === "buy" ? previous.plus(quantity) : previous.minus(quantity),
    });
  }
  const sold = new Set([...balances.values()].map(balance => balance.instrumentId));
  for (const { instrumentId, quantity } of balances.values()) {
    if (!quantity.isZero()) sold.delete(instrumentId);
  }
  return sold;
}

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
