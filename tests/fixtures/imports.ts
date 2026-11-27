import type Database from "better-sqlite3";
import type { Account, Instrument } from "../../shared/contracts.ts";
import { createMetadata } from "../../server/records.ts";
export function seedImportDatabase(db: Database.Database): { account: Account; instrument: Instrument } {
  const account = createMetadata(db, "accounts", { name: "Broker", institution: "Bank", kind: "broker" }) as Account;
  const instrument = createMetadata(db, "instruments", { name: "ETF", assetType: "etf", quotation: "per-unit", isin: "IE001" }) as Instrument;
  return { account, instrument };
}
