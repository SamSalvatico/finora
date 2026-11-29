CREATE TABLE income (
 id TEXT PRIMARY KEY,
 date TEXT NOT NULL,
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
 instrument_id TEXT NOT NULL REFERENCES instruments(id) ON DELETE RESTRICT,
 payment_type TEXT NOT NULL CHECK(payment_type IN ('dividend','coupon')),
 amount TEXT NOT NULL,
 note TEXT NOT NULL DEFAULT ''
);
CREATE INDEX income_date ON income(date);
