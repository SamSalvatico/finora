import type { Transaction } from "@financial-life/domain/contracts";
export function transaction(patch: Partial<Transaction> = {}): Transaction {
  return {
    id: "t1",
    accountId: "a",
    instrumentId: "i",
    date: "2024-01-01",
    withinDayOrder: 1,
    action: "buy",
    quantity: "10",
    quote: "5",
    fee: "7",
    actualTotal: null,
    note: "",
    ...patch,
  };
}
export const history = [
  transaction(),
  transaction({ id: "t2", date: "2024-02-01", quote: "7", fee: "3" }),
  transaction({
    id: "t3",
    date: "2024-03-01",
    action: "sell",
    quantity: "5",
    quote: "9",
    fee: "2",
  }),
];
