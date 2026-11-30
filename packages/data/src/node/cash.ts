import type Database from "better-sqlite3";
import type { CashSnapshot, Transaction, TransactionInput, Quotation } from "@financial-life/domain/contracts";
import { DomainError } from "@financial-life/domain/contracts";
import { Decimal, settlementTotal } from "@financial-life/domain/finance";

export type CashAdjustment = { transactionId: string; accountId: string; date: string; amount: string };
export function cashChange(row: TransactionInput, quotation: Quotation) {
  const total = new Decimal(settlementTotal(row, quotation));
  return (row.action === "buy" ? total.negated() : total).toString();
}
export function listCashAdjustments(db: Database.Database): CashAdjustment[] {
  return db.prepare("SELECT transaction_id AS transactionId, account_id AS accountId, date, amount FROM cash_adjustments ORDER BY date,transaction_id").all() as CashAdjustment[];
}
export function calculatedCash(snapshot: CashSnapshot | undefined, adjustments: readonly CashAdjustment[], date: string) {
  if (!snapshot) return { value: null, calculated: false };
  const eligible = adjustments.filter(a => a.accountId === snapshot.accountId && a.date > snapshot.date && a.date <= date);
  return { value: eligible.reduce((value, a) => value.plus(a.amount), new Decimal(snapshot.balance)).toString(), calculated: eligible.length > 0 };
}
export function syncCashAdjustment(db: Database.Database, row: Transaction, old?: Transaction) {
  if (!row.cashAdjustment) {
    db.prepare("DELETE FROM cash_adjustments WHERE transaction_id=?").run(row.id);
    return;
  }
  const account = db.prepare("SELECT kind,holds_cash AS holdsCash FROM accounts WHERE id=?").get(row.accountId) as { kind: string; holdsCash: number } | undefined;
  if (!account || account.kind !== "broker" || (!account.holdsCash && !(old?.cashAdjustment && old.accountId === row.accountId)))
    throw new DomainError("Choose a broker with cash tracking enabled or disable the cash adjustment", 422, [{ field: "cashAdjustment", message: "Choose a broker with cash tracking enabled or disable the cash adjustment" }]);
  const instrument = db.prepare("SELECT quotation FROM instruments WHERE id=?").get(row.instrumentId) as { quotation: Quotation };
  db.prepare("INSERT INTO cash_adjustments(transaction_id,account_id,date,amount) VALUES(?,?,?,?) ON CONFLICT(transaction_id) DO UPDATE SET account_id=excluded.account_id,date=excluded.date,amount=excluded.amount")
    .run(row.id, row.accountId, row.date, cashChange(row, instrument.quotation));
}
