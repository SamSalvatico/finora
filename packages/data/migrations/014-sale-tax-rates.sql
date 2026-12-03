CREATE TABLE sale_tax_default_rates (
 asset_type TEXT PRIMARY KEY CHECK(asset_type IN ('etf','bond','stock','certificate','fund')),
 rate TEXT NOT NULL
) STRICT;

CREATE TABLE sale_tax_instrument_overrides (
 instrument_id TEXT PRIMARY KEY REFERENCES instruments(id) ON DELETE CASCADE,
 rate TEXT NOT NULL
) STRICT;
