ALTER TABLE instruments ADD COLUMN market TEXT;
ALTER TABLE instruments ADD COLUMN eodhd_quotation_confirmed INTEGER NOT NULL DEFAULT 0 CHECK(eodhd_quotation_confirmed IN (0,1));
ALTER TABLE instruments ADD COLUMN eodhd_ticker TEXT;
ALTER TABLE instruments ADD COLUMN eodhd_exchange TEXT;
CREATE TABLE eodhd_results (instrument_id TEXT PRIMARY KEY REFERENCES instruments(id) ON DELETE CASCADE, ticker TEXT NOT NULL, exchange TEXT NOT NULL, date TEXT NOT NULL, quote TEXT NOT NULL) STRICT;
CREATE TABLE eodhd_receipts (id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, result TEXT NOT NULL) STRICT;
