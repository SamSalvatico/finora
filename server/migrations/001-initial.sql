CREATE TABLE accounts (
 id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, institution TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('bank','broker')), tracking_start TEXT, tracking_end TEXT,
 CHECK(tracking_start IS NULL OR tracking_end IS NULL OR tracking_start <= tracking_end)
) STRICT;
CREATE TABLE instruments (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, isin TEXT UNIQUE,
 asset_type TEXT NOT NULL CHECK(asset_type IN ('etf','bond','certificate','fund')),
 quotation TEXT NOT NULL CHECK(quotation IN ('per-unit','percentage'))
) STRICT;
CREATE TABLE transactions (
 id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id),
 instrument_id TEXT NOT NULL REFERENCES instruments(id), date TEXT NOT NULL,
 within_day_order INTEGER NOT NULL CHECK(within_day_order > 0),
 action TEXT NOT NULL CHECK(action IN ('buy','sell','redemption')),
 quantity TEXT NOT NULL, quote TEXT NOT NULL, fee TEXT NOT NULL,
 actual_total TEXT, note TEXT NOT NULL DEFAULT '',
 UNIQUE(account_id,instrument_id,date,within_day_order)
) STRICT;
CREATE TABLE prices (
 instrument_id TEXT NOT NULL REFERENCES instruments(id), date TEXT NOT NULL, quote TEXT NOT NULL,
 PRIMARY KEY(instrument_id,date)
) STRICT;
CREATE TABLE cash_snapshots (
 account_id TEXT NOT NULL REFERENCES accounts(id), date TEXT NOT NULL, balance TEXT NOT NULL,
 PRIMARY KEY(account_id,date)
) STRICT;
CREATE INDEX transactions_history ON transactions(account_id,instrument_id,date,within_day_order);
