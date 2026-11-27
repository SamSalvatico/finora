CREATE TABLE import_receipts (
  id TEXT PRIMARY KEY,
  fingerprint TEXT NOT NULL,
  result TEXT NOT NULL
) STRICT;
