import type { Action, AssetType, Holding, Instrument, Transaction } from "./contracts.ts";
import type { Income } from "./income.ts";
import type { SaleTaxEstimate } from "./sale-tax.ts";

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

export type InstrumentReport = {
  instrument: Instrument;
  from: string;
  to: string;
  holdings: Holding[];
  purchases: Transaction[];
  income: Income[];
  disposals: (RealizedDisposal & {
    quote: string;
    gainBeforeSaleFees: string;
    gainBeforeSaleFeesPercentage: string | null;
    estimatedAfterTaxGain: string | null;
    estimatedAfterTaxGainPercentage: string | null;
    estimate: SaleTaxEstimate;
  })[];
};
