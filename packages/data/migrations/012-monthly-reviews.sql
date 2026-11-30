-- Review history deliberately has no foreign keys to editable financial records.
CREATE TABLE monthly_reviews (
 month TEXT PRIMARY KEY,
 status TEXT NOT NULL DEFAULT 'draft',
 stale_days INTEGER NOT NULL DEFAULT 7,
 completed_at TEXT
);
CREATE TABLE review_accounts (
 month TEXT NOT NULL REFERENCES monthly_reviews(month),
 account_id TEXT NOT NULL,
 account_json TEXT NOT NULL,
 evidence_json TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft',
 not_applicable_reason TEXT NOT NULL DEFAULT '',
 snapshot_history_json TEXT NOT NULL DEFAULT '[]',
 PRIMARY KEY(month,account_id)
);
CREATE TABLE review_checks (
 month TEXT NOT NULL,
 account_id TEXT NOT NULL,
 check_key TEXT NOT NULL,
 decision TEXT NOT NULL,
 reason TEXT NOT NULL DEFAULT '',
 checked_at TEXT NOT NULL,
 fingerprint TEXT NOT NULL,
 evidence_json TEXT NOT NULL,
 needs_review INTEGER NOT NULL DEFAULT 0 CHECK(needs_review IN (0,1)),
 PRIMARY KEY(month,account_id,check_key),
 FOREIGN KEY(month,account_id) REFERENCES review_accounts(month,account_id)
);
CREATE TABLE review_versions (
 id TEXT PRIMARY KEY,
 month TEXT NOT NULL REFERENCES monthly_reviews(month),
 account_id TEXT,
 completed_at TEXT NOT NULL,
 payload_json TEXT NOT NULL
);
CREATE TABLE review_dependencies (
 month TEXT NOT NULL,
 account_id TEXT NOT NULL,
 check_key TEXT NOT NULL,
 source_kind TEXT NOT NULL,
 source_id TEXT,
 scope_account TEXT,
 scope_instrument TEXT,
 from_date TEXT,
 to_date TEXT,
 FOREIGN KEY(month,account_id,check_key) REFERENCES review_checks(month,account_id,check_key)
);
CREATE INDEX review_dependencies_source ON review_dependencies(source_kind,scope_account,scope_instrument);
CREATE TRIGGER review_accounts_insert AFTER INSERT ON accounts BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='accounts' AND (d.source_id IS NULL OR d.source_id=NEW.id) AND (d.scope_account IS NULL OR d.scope_account=NEW.id)));
END;
CREATE TRIGGER review_accounts_update AFTER UPDATE ON accounts BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE d.source_kind='accounts' AND (d.source_id=OLD.id OR d.source_id=NEW.id) AND (OLD.name IS NOT NEW.name OR OLD.institution IS NOT NEW.institution OR OLD.kind IS NOT NEW.kind OR OLD.holds_cash IS NOT NEW.holds_cash OR (CASE WHEN OLD.tracking_start IS NULL OR OLD.tracking_start<=d.month||'-01' THEN d.month||'-01' WHEN OLD.tracking_start>date(d.month||'-01','+1 month','-1 day') THEN 'after-month' ELSE OLD.tracking_start END) IS NOT (CASE WHEN NEW.tracking_start IS NULL OR NEW.tracking_start<=d.month||'-01' THEN d.month||'-01' WHEN NEW.tracking_start>date(d.month||'-01','+1 month','-1 day') THEN 'after-month' ELSE NEW.tracking_start END) OR (CASE WHEN OLD.tracking_end IS NULL OR OLD.tracking_end>=date(d.month||'-01','+1 month','-1 day') THEN date(d.month||'-01','+1 month','-1 day') WHEN OLD.tracking_end<d.month||'-01' THEN 'before-month' ELSE OLD.tracking_end END) IS NOT (CASE WHEN NEW.tracking_end IS NULL OR NEW.tracking_end>=date(d.month||'-01','+1 month','-1 day') THEN date(d.month||'-01','+1 month','-1 day') WHEN NEW.tracking_end<d.month||'-01' THEN 'before-month' ELSE NEW.tracking_end END)));
END;
CREATE TRIGGER review_accounts_delete AFTER DELETE ON accounts BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='accounts' AND (d.source_id IS NULL OR d.source_id=OLD.id) AND (d.scope_account IS NULL OR d.scope_account=OLD.id)));
END;
CREATE TRIGGER review_instruments_insert AFTER INSERT ON instruments BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='instruments' AND (d.source_id IS NULL OR d.source_id=NEW.id) AND (d.scope_instrument IS NULL OR d.scope_instrument=NEW.id)));
END;
CREATE TRIGGER review_instruments_update AFTER UPDATE ON instruments BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='instruments' AND (d.source_id IS NULL OR d.source_id=OLD.id) AND (d.scope_instrument IS NULL OR d.scope_instrument=OLD.id)) OR (d.source_kind='instruments' AND (d.source_id IS NULL OR d.source_id=NEW.id) AND (d.scope_instrument IS NULL OR d.scope_instrument=NEW.id)));
END;
CREATE TRIGGER review_instruments_delete AFTER DELETE ON instruments BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='instruments' AND (d.source_id IS NULL OR d.source_id=OLD.id) AND (d.scope_instrument IS NULL OR d.scope_instrument=OLD.id)));
END;
CREATE TRIGGER review_transactions_insert AFTER INSERT ON transactions BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='transactions' AND (d.source_id IS NULL OR d.source_id=NEW.id) AND (d.scope_account IS NULL OR d.scope_account=NEW.account_id) AND (d.scope_instrument IS NULL OR d.scope_instrument=NEW.instrument_id) AND (d.from_date IS NULL OR NEW.date>=d.from_date) AND (d.to_date IS NULL OR NEW.date<=d.to_date)));
END;
CREATE TRIGGER review_transactions_update AFTER UPDATE ON transactions BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='transactions' AND (d.source_id IS NULL OR d.source_id=OLD.id) AND (d.scope_account IS NULL OR d.scope_account=OLD.account_id) AND (d.scope_instrument IS NULL OR d.scope_instrument=OLD.instrument_id) AND (d.from_date IS NULL OR OLD.date>=d.from_date) AND (d.to_date IS NULL OR OLD.date<=d.to_date)) OR (d.source_kind='transactions' AND (d.source_id IS NULL OR d.source_id=NEW.id) AND (d.scope_account IS NULL OR d.scope_account=NEW.account_id) AND (d.scope_instrument IS NULL OR d.scope_instrument=NEW.instrument_id) AND (d.from_date IS NULL OR NEW.date>=d.from_date) AND (d.to_date IS NULL OR NEW.date<=d.to_date)));
END;
CREATE TRIGGER review_transactions_delete AFTER DELETE ON transactions BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='transactions' AND (d.source_id IS NULL OR d.source_id=OLD.id) AND (d.scope_account IS NULL OR d.scope_account=OLD.account_id) AND (d.scope_instrument IS NULL OR d.scope_instrument=OLD.instrument_id) AND (d.from_date IS NULL OR OLD.date>=d.from_date) AND (d.to_date IS NULL OR OLD.date<=d.to_date)));
END;
CREATE TRIGGER review_prices_insert AFTER INSERT ON prices BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='prices' AND (d.scope_instrument IS NULL OR d.scope_instrument=NEW.instrument_id) AND (d.from_date IS NULL OR NEW.date>=d.from_date) AND (d.to_date IS NULL OR NEW.date<=d.to_date)));
END;
CREATE TRIGGER review_prices_update AFTER UPDATE ON prices BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='prices' AND (d.scope_instrument IS NULL OR d.scope_instrument=OLD.instrument_id) AND (d.from_date IS NULL OR OLD.date>=d.from_date) AND (d.to_date IS NULL OR OLD.date<=d.to_date)) OR (d.source_kind='prices' AND (d.scope_instrument IS NULL OR d.scope_instrument=NEW.instrument_id) AND (d.from_date IS NULL OR NEW.date>=d.from_date) AND (d.to_date IS NULL OR NEW.date<=d.to_date)));
END;
CREATE TRIGGER review_prices_delete AFTER DELETE ON prices BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='prices' AND (d.scope_instrument IS NULL OR d.scope_instrument=OLD.instrument_id) AND (d.from_date IS NULL OR OLD.date>=d.from_date) AND (d.to_date IS NULL OR OLD.date<=d.to_date)));
END;
CREATE TRIGGER review_cash_snapshots_insert AFTER INSERT ON cash_snapshots BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='cash_snapshots' AND (d.scope_account IS NULL OR d.scope_account=NEW.account_id) AND (d.from_date IS NULL OR NEW.date>=d.from_date) AND (d.to_date IS NULL OR NEW.date<=d.to_date)));
END;
CREATE TRIGGER review_cash_snapshots_update AFTER UPDATE ON cash_snapshots BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='cash_snapshots' AND (d.scope_account IS NULL OR d.scope_account=OLD.account_id) AND (d.from_date IS NULL OR OLD.date>=d.from_date) AND (d.to_date IS NULL OR OLD.date<=d.to_date)) OR (d.source_kind='cash_snapshots' AND (d.scope_account IS NULL OR d.scope_account=NEW.account_id) AND (d.from_date IS NULL OR NEW.date>=d.from_date) AND (d.to_date IS NULL OR NEW.date<=d.to_date)));
END;
CREATE TRIGGER review_cash_snapshots_delete AFTER DELETE ON cash_snapshots BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='cash_snapshots' AND (d.scope_account IS NULL OR d.scope_account=OLD.account_id) AND (d.from_date IS NULL OR OLD.date>=d.from_date) AND (d.to_date IS NULL OR OLD.date<=d.to_date)));
END;
CREATE TRIGGER review_cash_adjustments_insert AFTER INSERT ON cash_adjustments BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='cash_adjustments' AND (d.source_id IS NULL OR d.source_id=NEW.transaction_id) AND (d.scope_account IS NULL OR d.scope_account=NEW.account_id) AND (d.from_date IS NULL OR NEW.date>=d.from_date) AND (d.to_date IS NULL OR NEW.date<=d.to_date)));
END;
CREATE TRIGGER review_cash_adjustments_update AFTER UPDATE ON cash_adjustments BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='cash_adjustments' AND (d.source_id IS NULL OR d.source_id=OLD.transaction_id) AND (d.scope_account IS NULL OR d.scope_account=OLD.account_id) AND (d.from_date IS NULL OR OLD.date>=d.from_date) AND (d.to_date IS NULL OR OLD.date<=d.to_date)) OR (d.source_kind='cash_adjustments' AND (d.source_id IS NULL OR d.source_id=NEW.transaction_id) AND (d.scope_account IS NULL OR d.scope_account=NEW.account_id) AND (d.from_date IS NULL OR NEW.date>=d.from_date) AND (d.to_date IS NULL OR NEW.date<=d.to_date)));
END;
CREATE TRIGGER review_cash_adjustments_delete AFTER DELETE ON cash_adjustments BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='cash_adjustments' AND (d.source_id IS NULL OR d.source_id=OLD.transaction_id) AND (d.scope_account IS NULL OR d.scope_account=OLD.account_id) AND (d.from_date IS NULL OR OLD.date>=d.from_date) AND (d.to_date IS NULL OR OLD.date<=d.to_date)));
END;
CREATE TRIGGER review_income_insert AFTER INSERT ON income BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='income' AND (d.source_id IS NULL OR d.source_id=NEW.id) AND (d.scope_account IS NULL OR d.scope_account=NEW.account_id) AND (d.scope_instrument IS NULL OR d.scope_instrument=NEW.instrument_id) AND (d.from_date IS NULL OR NEW.date>=d.from_date) AND (d.to_date IS NULL OR NEW.date<=d.to_date)));
END;
CREATE TRIGGER review_income_update AFTER UPDATE ON income BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='income' AND (d.source_id IS NULL OR d.source_id=OLD.id) AND (d.scope_account IS NULL OR d.scope_account=OLD.account_id) AND (d.scope_instrument IS NULL OR d.scope_instrument=OLD.instrument_id) AND (d.from_date IS NULL OR OLD.date>=d.from_date) AND (d.to_date IS NULL OR OLD.date<=d.to_date)) OR (d.source_kind='income' AND (d.source_id IS NULL OR d.source_id=NEW.id) AND (d.scope_account IS NULL OR d.scope_account=NEW.account_id) AND (d.scope_instrument IS NULL OR d.scope_instrument=NEW.instrument_id) AND (d.from_date IS NULL OR NEW.date>=d.from_date) AND (d.to_date IS NULL OR NEW.date<=d.to_date)));
END;
CREATE TRIGGER review_income_delete AFTER DELETE ON income BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='income' AND (d.source_id IS NULL OR d.source_id=OLD.id) AND (d.scope_account IS NULL OR d.scope_account=OLD.account_id) AND (d.scope_instrument IS NULL OR d.scope_instrument=OLD.instrument_id) AND (d.from_date IS NULL OR OLD.date>=d.from_date) AND (d.to_date IS NULL OR OLD.date<=d.to_date)));
END;
CREATE TRIGGER review_bond_payments_insert AFTER INSERT ON bond_payments BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='bond_payments' AND (d.source_id IS NULL OR d.source_id=NEW.id) AND (d.scope_instrument IS NULL OR d.scope_instrument=NEW.instrument_id) AND (d.from_date IS NULL OR NEW.date>=d.from_date) AND (d.to_date IS NULL OR NEW.date<=d.to_date)));
END;
CREATE TRIGGER review_bond_payments_update AFTER UPDATE ON bond_payments BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='bond_payments' AND (d.source_id IS NULL OR d.source_id=OLD.id) AND (d.scope_instrument IS NULL OR d.scope_instrument=OLD.instrument_id) AND (d.from_date IS NULL OR OLD.date>=d.from_date) AND (d.to_date IS NULL OR OLD.date<=d.to_date)) OR (d.source_kind='bond_payments' AND (d.source_id IS NULL OR d.source_id=NEW.id) AND (d.scope_instrument IS NULL OR d.scope_instrument=NEW.instrument_id) AND (d.from_date IS NULL OR NEW.date>=d.from_date) AND (d.to_date IS NULL OR NEW.date<=d.to_date)));
END;
CREATE TRIGGER review_bond_payments_delete AFTER DELETE ON bond_payments BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='bond_payments' AND (d.source_id IS NULL OR d.source_id=OLD.id) AND (d.scope_instrument IS NULL OR d.scope_instrument=OLD.instrument_id) AND (d.from_date IS NULL OR OLD.date>=d.from_date) AND (d.to_date IS NULL OR OLD.date<=d.to_date)));
END;
CREATE TRIGGER review_bond_receipts_insert AFTER INSERT ON bond_receipts BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='bond_receipts' AND (d.source_id IS NULL OR d.source_id=NEW.payment_id) AND (d.scope_account IS NULL OR d.scope_account=NEW.account_id)));
END;
CREATE TRIGGER review_bond_receipts_update AFTER UPDATE ON bond_receipts BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='bond_receipts' AND (d.source_id IS NULL OR d.source_id=OLD.payment_id) AND (d.scope_account IS NULL OR d.scope_account=OLD.account_id)) OR (d.source_kind='bond_receipts' AND (d.source_id IS NULL OR d.source_id=NEW.payment_id) AND (d.scope_account IS NULL OR d.scope_account=NEW.account_id)));
END;
CREATE TRIGGER review_bond_receipts_delete AFTER DELETE ON bond_receipts BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='bond_receipts' AND (d.source_id IS NULL OR d.source_id=OLD.payment_id) AND (d.scope_account IS NULL OR d.scope_account=OLD.account_id)));
END;
CREATE TRIGGER review_bond_actual_links_insert AFTER INSERT ON bond_actual_links BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='bond_actual_links' AND (d.source_id IS NULL OR d.source_id=NEW.payment_id) AND (d.scope_account IS NULL OR d.scope_account=NEW.account_id)));
END;
CREATE TRIGGER review_bond_actual_links_update AFTER UPDATE ON bond_actual_links BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='bond_actual_links' AND (d.source_id IS NULL OR d.source_id=OLD.payment_id) AND (d.scope_account IS NULL OR d.scope_account=OLD.account_id)) OR (d.source_kind='bond_actual_links' AND (d.source_id IS NULL OR d.source_id=NEW.payment_id) AND (d.scope_account IS NULL OR d.scope_account=NEW.account_id)));
END;
CREATE TRIGGER review_bond_actual_links_delete AFTER DELETE ON bond_actual_links BEGIN
 UPDATE review_checks SET needs_review=1 WHERE (month,account_id,check_key) IN (SELECT d.month,d.account_id,d.check_key FROM review_dependencies d WHERE (d.source_kind='bond_actual_links' AND (d.source_id IS NULL OR d.source_id=OLD.payment_id) AND (d.scope_account IS NULL OR d.scope_account=OLD.account_id)));
END;
