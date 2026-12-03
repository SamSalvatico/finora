import { DomainError, type AssetType } from "./contracts.ts";
import { Decimal } from "./finance.ts";

export type SaleTaxRates = Partial<Record<AssetType, string>>;
export type SaleTaxRateChanges = Partial<Record<AssetType, string | null>>;
export type SaleTaxEstimate = {
  transactionId: string;
  netProceeds: string;
  proceedsSource: "settlement" | "quote";
  allocatedCost: string;
  profitLoss: string;
  rate: string | null;
  rateSource: "instrument" | "asset-type" | null;
  estimatedTax: string | null;
};

export function estimateSaleTaxForGain(gain: string, rate: string): string {
  return Decimal.max(gain, 0).times(rate).div(100).toFixed(2);
}

export function normalizeSaleTaxRate(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length > 1000 || !/^\d+(?:\.\d+)?$/.test(value) || new Decimal(value).gt(100)) {
    const message = "Enter a sale tax rate from 0% through 100%.";
    throw new DomainError(message, 422, [{ field, message }]);
  }
  return new Decimal(value).toFixed();
}
