import type { Action, AssetType } from "./contracts.ts";

export type RealizedAmounts = {
  netProceeds: string;
  allocatedCost: string;
  fees: string;
  profitLoss: string;
  percentage: string | null;
};
export type RealizedDisposal = RealizedAmounts & {
  transactionId: string;
  date: string;
  withinDayOrder: number;
  action: Exclude<Action, "buy">;
  accountId: string;
  accountName: string;
  instrumentId: string;
  instrumentName: string;
  assetType: AssetType;
  quantity: string;
  actualTotal: string | null;
};
export type RealizedGroup = RealizedAmounts & { id: string; name: string };
export type RealizedReport = {
  from: string;
  to: string;
  total: RealizedAmounts;
  byInstrument: RealizedGroup[];
  byAccount: RealizedGroup[];
  disposals: RealizedDisposal[];
};
