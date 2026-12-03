import { assetTypes, DomainError, type AssetType } from "@financial-life/domain/contracts";
import { normalizeSaleTaxRate, type SaleTaxRateChanges, type SaleTaxRates } from "@financial-life/domain/sale-tax";
import type { Database } from "../database.ts";

export function saleTaxRates(db: Database): SaleTaxRates {
  const rows = db.prepare("SELECT asset_type AS assetType, rate FROM sale_tax_default_rates").all() as { assetType: AssetType; rate: string }[];
  return Object.fromEntries(rows.map(({ assetType, rate }) => [assetType, rate]));
}

export function saleTaxRateOverrides(db: Database): Map<string, string> {
  const rows = db.prepare("SELECT instrument_id AS instrumentId, rate FROM sale_tax_instrument_overrides").all() as { instrumentId: string; rate: string }[];
  return new Map(rows.map(({ instrumentId, rate }) => [instrumentId, rate]));
}

export function updateSaleTaxRates(db: Database, changes: SaleTaxRateChanges): SaleTaxRates {
  const rates = Object.entries(changes).map(([assetType, rate]) => {
    if (!assetTypes.includes(assetType as AssetType)) throw new DomainError("Choose a supported asset type.", 422);
    return [assetType, rate === null ? null : normalizeSaleTaxRate(rate, assetType)] as const;
  });
  return db.transaction(() => {
    const clear = db.prepare("DELETE FROM sale_tax_default_rates WHERE asset_type=?");
    const save = db.prepare("INSERT INTO sale_tax_default_rates VALUES(?,?) ON CONFLICT(asset_type) DO UPDATE SET rate=excluded.rate");
    for (const [assetType, rate] of rates) {
      if (rate === null) clear.run(assetType);
      else save.run(assetType, rate);
    }
    return saleTaxRates(db);
  }).immediate();
}

export function saveSaleTaxRateOverride(db: Database, instrumentId: string, rate: string | null): void {
  if (rate === null) db.prepare("DELETE FROM sale_tax_instrument_overrides WHERE instrument_id=?").run(instrumentId);
  else db.prepare("INSERT INTO sale_tax_instrument_overrides VALUES(?,?) ON CONFLICT(instrument_id) DO UPDATE SET rate=excluded.rate").run(instrumentId, rate);
}
