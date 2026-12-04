-- Keep instrument IDs and all referencing records in place while replacing the classification constraints.
CREATE TEMP TABLE previous_instrument_classification (
 id TEXT PRIMARY KEY, asset_type TEXT NOT NULL, exposure TEXT NOT NULL
) WITHOUT ROWID;
INSERT INTO previous_instrument_classification SELECT id, asset_type, exposure FROM instruments;
ALTER TABLE instruments DROP COLUMN exposure;
ALTER TABLE instruments DROP COLUMN asset_type;
ALTER TABLE instruments ADD COLUMN asset_type TEXT NOT NULL DEFAULT 'etf'
 CHECK(asset_type IN ('etf','bond','stock','certificate','fund','etc','etn'));
ALTER TABLE instruments ADD COLUMN exposure TEXT NOT NULL DEFAULT 'unspecified'
 CHECK(exposure IN ('unspecified','equity','government-bonds','corporate-bonds','diversified-bonds','money-market','commodities','mixed','other'))
 CHECK(asset_type <> 'stock' OR exposure = 'equity')
 CHECK(asset_type <> 'bond' OR exposure IN ('unspecified','government-bonds','corporate-bonds','diversified-bonds','mixed','other'));
UPDATE instruments SET (asset_type, exposure) = (
 SELECT previous.asset_type, previous.exposure FROM previous_instrument_classification previous
 WHERE previous.id = instruments.id
);
DROP TABLE previous_instrument_classification;

ALTER TABLE transactions ADD COLUMN gross_disposal_proceeds TEXT
 CHECK(action <> 'buy' OR gross_disposal_proceeds IS NULL);

CREATE TABLE instrument_tax_settings (
 instrument_id TEXT NOT NULL REFERENCES instruments(id) ON DELETE CASCADE,
 effective_date TEXT NOT NULL,
 mode TEXT NOT NULL CHECK(mode IN ('default','manual')),
 manual_rate TEXT CHECK(mode = 'manual' OR manual_rate IS NULL),
 bond_eligibility TEXT CHECK(bond_eligibility IN ('qualifying','standard')),
 qualifying_public_debt_share TEXT,
 PRIMARY KEY(instrument_id,effective_date)
) STRICT;

CREATE TABLE tax_residence (
 singleton INTEGER PRIMARY KEY CHECK(singleton = 1),
 country TEXT NOT NULL CHECK(country = 'IT')
) STRICT;
