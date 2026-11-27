-- Keep the instruments table and its referenced IDs in place while widening its type constraint.
ALTER TABLE instruments RENAME COLUMN asset_type TO previous_asset_type;
ALTER TABLE instruments ADD COLUMN asset_type TEXT NOT NULL DEFAULT 'etf'
 CHECK(asset_type IN ('etf','bond','stock','certificate','fund'));
UPDATE instruments SET asset_type = previous_asset_type;
ALTER TABLE instruments DROP COLUMN previous_asset_type;
ALTER TABLE instruments ADD COLUMN exposure TEXT NOT NULL DEFAULT 'unspecified'
 CHECK(exposure IN ('unspecified','equity','government-bonds','corporate-bonds','money-market','mixed','other'))
 CHECK(asset_type <> 'stock' OR exposure = 'equity')
 CHECK(asset_type <> 'bond' OR exposure IN ('unspecified','government-bonds','corporate-bonds','mixed','other'));
