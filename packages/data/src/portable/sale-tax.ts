import { DomainError, type AssetType } from "@financial-life/domain/contracts";
import { parseDate } from "@financial-life/domain/input";
import { normalizeSaleTaxRate, type InstrumentTaxSetting, type SaleTaxRateChanges, type SaleTaxRates, type TaxResidence } from "@financial-life/domain/sale-tax";
import type { Database } from "../database.ts";

export const legacySaleTaxAssetTypes = ["etf", "bond", "stock", "certificate", "fund"] as const;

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
    if (!legacySaleTaxAssetTypes.some(type => type === assetType)) throw new DomainError("Choose a supported asset type.", 422);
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

export function taxResidence(db: Database): TaxResidence {
  return db.prepare("SELECT country FROM tax_residence WHERE singleton=1").get() as TaxResidence | undefined ?? { country: null };
}

export function updateTaxResidence(db: Database, input: TaxResidence): TaxResidence {
  if (input.country === null) db.prepare("DELETE FROM tax_residence WHERE singleton=1").run();
  else if (input.country === "IT") db.prepare("INSERT OR IGNORE INTO tax_residence VALUES(1,?)").run(input.country);
  else throw new DomainError("Choose Italy as your tax residence.");
  return taxResidence(db);
}

const taxSettingsProjection = `effective_date AS effectiveDate, mode, manual_rate AS manualRate,
  bond_eligibility AS bondEligibility, qualifying_public_debt_share AS qualifyingPublicDebtShare`;

export function instrumentTaxHistories(db: Database): Map<string, InstrumentTaxSetting[]> {
  const rows = db.prepare(`SELECT instrument_id AS instrumentId, ${taxSettingsProjection}
    FROM instrument_tax_settings ORDER BY effective_date`).all() as (InstrumentTaxSetting & { instrumentId: string })[];
  const result = new Map<string, InstrumentTaxSetting[]>();
  for (const { instrumentId, ...setting } of rows) {
    const history = result.get(instrumentId) ?? [];
    history.push(setting);
    result.set(instrumentId, history);
  }
  return result;
}

export function instrumentTaxSettingAt(db: Database, instrumentId: string, date: string): InstrumentTaxSetting | undefined {
  return db.prepare(`SELECT ${taxSettingsProjection} FROM instrument_tax_settings
    WHERE instrument_id=? AND effective_date<=? ORDER BY effective_date DESC LIMIT 1`).get(instrumentId, date) as InstrumentTaxSetting | undefined;
}

export function normalizeInstrumentTaxSetting(input: unknown, assetType: AssetType): InstrumentTaxSetting {
  if (!input || typeof input !== "object") throw new DomainError("Enter instrument tax settings.");
  const { effectiveDate, mode, manualRate, bondEligibility, qualifyingPublicDebtShare } = input as InstrumentTaxSetting;
  if (typeof effectiveDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate))
    throw new DomainError("Enter an effective date in YYYY-MM-DD.");
  if (mode !== "default" && mode !== "manual") throw new DomainError("Choose default tax rules or a manual rate.");
  if (manualRate != null && mode !== "manual") throw new DomainError("Choose manual tax to enter a manual rate.");
  if (bondEligibility != null && (assetType !== "bond" || !["qualifying", "standard"].includes(bondEligibility)))
    throw new DomainError("Choose a supported bond tax eligibility.");
  if (qualifyingPublicDebtShare != null && assetType !== "etf" && assetType !== "fund")
    throw new DomainError("Enter the qualifying public-debt share for an ETF or fund.");
  const rate = (value: string | null | undefined, field: string) => value == null ? null : normalizeSaleTaxRate(value, field);
  return {
    effectiveDate: parseDate(effectiveDate, true),
    mode,
    manualRate: rate(manualRate, "manualRate"),
    bondEligibility: bondEligibility ?? null,
    qualifyingPublicDebtShare: rate(qualifyingPublicDebtShare, "qualifyingPublicDebtShare"),
  };
}

export function saveInstrumentTaxSetting(db: Database, instrumentId: string, setting: InstrumentTaxSetting): void {
  db.prepare(`INSERT INTO instrument_tax_settings
    (instrument_id,effective_date,mode,manual_rate,bond_eligibility,qualifying_public_debt_share) VALUES(?,?,?,?,?,?)
    ON CONFLICT(instrument_id,effective_date) DO UPDATE SET mode=excluded.mode, manual_rate=excluded.manual_rate,
    bond_eligibility=excluded.bond_eligibility, qualifying_public_debt_share=excluded.qualifying_public_debt_share`)
    .run(instrumentId, setting.effectiveDate, setting.mode, setting.manualRate, setting.bondEligibility, setting.qualifyingPublicDebtShare);
}
