ALTER TABLE transactions ADD COLUMN transaction_ref TEXT CHECK(transaction_ref IS NULL OR length(transaction_ref) > 0);
CREATE UNIQUE INDEX transactions_account_ref ON transactions(account_id, transaction_ref) WHERE transaction_ref IS NOT NULL;
