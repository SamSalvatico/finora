CREATE TABLE cash_adjustments (
  transaction_id TEXT PRIMARY KEY REFERENCES transactions(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  date TEXT NOT NULL,
  amount TEXT NOT NULL
);
CREATE INDEX cash_adjustments_account_date ON cash_adjustments(account_id,date);
CREATE TABLE manual_save_receipts (
  save_id TEXT PRIMARY KEY,
  fingerprint TEXT NOT NULL,
  result_json TEXT NOT NULL
);
