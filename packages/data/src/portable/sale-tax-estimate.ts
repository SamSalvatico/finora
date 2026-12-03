import { DomainError, type Quotation } from "@financial-life/domain/contracts";
import { advanceHolding, Decimal, disposalAmounts, emptyHolding } from "@financial-life/domain/finance";
import type { SaleTaxEstimate } from "@financial-life/domain/sale-tax";
import type { Database } from "../database.ts";
import { transactionHistoryThroughSale } from "./records.ts";

export function saleTaxEstimate(db: Database, id: string): SaleTaxEstimate {
  return db.transaction((): SaleTaxEstimate => {
    const history = transactionHistoryThroughSale(db, id);
    const sale = history.pop();
    if (!sale) throw new DomainError("Saved sale not found.", 404);

    const { quotation, overrideRate, defaultRate } = db.prepare(`SELECT instruments.quotation,
      sale_tax_instrument_overrides.rate AS overrideRate, sale_tax_default_rates.rate AS defaultRate
      FROM instruments
      LEFT JOIN sale_tax_instrument_overrides ON sale_tax_instrument_overrides.instrument_id=instruments.id
      LEFT JOIN sale_tax_default_rates ON sale_tax_default_rates.asset_type=instruments.asset_type
      WHERE instruments.id=?`).get(sale.instrumentId) as { quotation: Quotation; overrideRate: string | null; defaultRate: string | null };

    const before = history.reduce((state, trade) => advanceHolding(state, trade, quotation), emptyHolding());
    const after = advanceHolding(before, sale, quotation);
    const amounts = disposalAmounts(before, after, sale, quotation);
    const rate = overrideRate ?? defaultRate;
    return {
      transactionId: sale.id,
      ...amounts,
      proceedsSource: sale.actualTotal === null ? "quote" : "settlement",
      rate,
      rateSource: overrideRate !== null ? "instrument" : defaultRate !== null ? "asset-type" : null,
      estimatedTax: rate === null ? null : Decimal.max(amounts.profitLoss, 0).times(rate).div(100).toFixed(2),
    };
  })();
}
