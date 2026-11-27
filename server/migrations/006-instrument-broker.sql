ALTER TABLE instruments ADD COLUMN default_broker_id TEXT
 REFERENCES accounts(id) ON DELETE SET NULL;
