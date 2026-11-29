CREATE TABLE bond_payments (
 id TEXT PRIMARY KEY,
 instrument_id TEXT NOT NULL REFERENCES instruments(id) ON DELETE RESTRICT,
 date TEXT NOT NULL,
 payment_type TEXT NOT NULL CHECK(payment_type IN ('coupon','principal')),
 amount TEXT,
 basis TEXT NOT NULL CHECK(basis IN ('per-unit','percentage')),
 reference_date TEXT,
 note TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX bond_final_maturity ON bond_payments(instrument_id) WHERE payment_type='principal';
CREATE TABLE bond_receipts (
 payment_id TEXT NOT NULL REFERENCES bond_payments(id) ON DELETE CASCADE,
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
 status TEXT NOT NULL CHECK(status IN ('unconfirmed','partial','received','not-expected')),
 note TEXT NOT NULL DEFAULT '',
 quantity_override TEXT,
 quantity_date TEXT NOT NULL,
 fingerprint TEXT NOT NULL,
 needs_review INTEGER NOT NULL DEFAULT 0 CHECK(needs_review IN (0,1)),
 PRIMARY KEY(payment_id,account_id)
);
CREATE TABLE bond_actual_links (
 payment_id TEXT NOT NULL,
 account_id TEXT NOT NULL,
 source_kind TEXT NOT NULL CHECK(source_kind IN ('income','redemption')),
 source_id TEXT NOT NULL,
 combined INTEGER NOT NULL DEFAULT 0 CHECK(combined IN (0,1)),
 PRIMARY KEY(payment_id,account_id,source_kind,source_id),
 FOREIGN KEY(payment_id,account_id) REFERENCES bond_receipts(payment_id,account_id) ON DELETE CASCADE
);
CREATE TRIGGER bond_payment_changed AFTER UPDATE ON bond_payments BEGIN
 UPDATE bond_receipts SET needs_review=1 WHERE payment_id=NEW.id AND status<>'unconfirmed';
END;
CREATE TRIGGER bond_income_changed AFTER UPDATE ON income BEGIN
 UPDATE bond_receipts SET needs_review=1 WHERE (payment_id,account_id) IN (SELECT payment_id,account_id FROM bond_actual_links WHERE source_kind='income' AND source_id=OLD.id);
 DELETE FROM bond_actual_links WHERE source_kind='income' AND source_id=OLD.id AND (account_id<>NEW.account_id OR NEW.payment_type<>'coupon' OR NOT EXISTS(SELECT 1 FROM bond_payments p WHERE p.id=payment_id AND p.instrument_id=NEW.instrument_id AND p.payment_type='coupon'));
END;
CREATE TRIGGER bond_income_deleted BEFORE DELETE ON income BEGIN
 UPDATE bond_receipts SET needs_review=1 WHERE (payment_id,account_id) IN (SELECT payment_id,account_id FROM bond_actual_links WHERE source_kind='income' AND source_id=OLD.id);
 DELETE FROM bond_actual_links WHERE source_kind='income' AND source_id=OLD.id;
END;
CREATE TRIGGER bond_redemption_changed AFTER UPDATE ON transactions BEGIN
 UPDATE bond_receipts SET needs_review=1 WHERE (payment_id,account_id) IN (SELECT payment_id,account_id FROM bond_actual_links WHERE source_kind='redemption' AND source_id=OLD.id);
 DELETE FROM bond_actual_links WHERE source_kind='redemption' AND source_id=OLD.id AND (account_id<>NEW.account_id OR NEW.action<>'redemption' OR NOT EXISTS(SELECT 1 FROM bond_payments p WHERE p.id=payment_id AND p.instrument_id=NEW.instrument_id));
END;
CREATE TRIGGER bond_redemption_deleted BEFORE DELETE ON transactions BEGIN
 UPDATE bond_receipts SET needs_review=1 WHERE (payment_id,account_id) IN (SELECT payment_id,account_id FROM bond_actual_links WHERE source_kind='redemption' AND source_id=OLD.id);
 DELETE FROM bond_actual_links WHERE source_kind='redemption' AND source_id=OLD.id;
END;
CREATE TRIGGER bond_quotation_changed AFTER UPDATE OF quotation ON instruments WHEN OLD.quotation<>NEW.quotation BEGIN
 UPDATE bond_receipts SET needs_review=1 WHERE payment_id IN (SELECT id FROM bond_payments WHERE instrument_id=NEW.id) AND status<>'unconfirmed';
END;
-- Keep a review request after a history correction, even if values are later restored.
CREATE TRIGGER bond_quantity_inserted AFTER INSERT ON transactions BEGIN
 UPDATE bond_receipts SET needs_review=1 WHERE status<>'unconfirmed' AND quantity_override IS NULL AND account_id=NEW.account_id AND payment_id IN (SELECT id FROM bond_payments WHERE instrument_id=NEW.instrument_id AND NEW.date<=MIN(COALESCE(reference_date,date(date,'-1 day')),bond_receipts.quantity_date));
END;
CREATE TRIGGER bond_quantity_deleted BEFORE DELETE ON transactions BEGIN
 UPDATE bond_receipts SET needs_review=1 WHERE status<>'unconfirmed' AND quantity_override IS NULL AND account_id=OLD.account_id AND payment_id IN (SELECT id FROM bond_payments WHERE instrument_id=OLD.instrument_id AND OLD.date<=MIN(COALESCE(reference_date,date(date,'-1 day')),bond_receipts.quantity_date));
END;
CREATE TRIGGER bond_quantity_changed AFTER UPDATE ON transactions WHEN OLD.quantity<>NEW.quantity OR OLD.date<>NEW.date OR OLD.action<>NEW.action OR OLD.account_id<>NEW.account_id OR OLD.instrument_id<>NEW.instrument_id BEGIN
 UPDATE bond_receipts SET needs_review=1 WHERE status<>'unconfirmed' AND quantity_override IS NULL AND ((account_id=OLD.account_id AND payment_id IN (SELECT id FROM bond_payments WHERE instrument_id=OLD.instrument_id AND OLD.date<=MIN(COALESCE(reference_date,date(date,'-1 day')),bond_receipts.quantity_date))) OR (account_id=NEW.account_id AND payment_id IN (SELECT id FROM bond_payments WHERE instrument_id=NEW.instrument_id AND NEW.date<=MIN(COALESCE(reference_date,date(date,'-1 day')),bond_receipts.quantity_date))));
END;
