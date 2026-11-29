-- These instance-local tables are deliberately excluded from portable backups.
CREATE TABLE dataset_generation (singleton INTEGER PRIMARY KEY CHECK(singleton=1), generation TEXT NOT NULL);
INSERT INTO dataset_generation VALUES(1, lower(hex(randomblob(16))));
CREATE TABLE backup_recovery (singleton INTEGER PRIMARY KEY CHECK(singleton=1), backup_json TEXT NOT NULL);
CREATE TABLE restore_operations (id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, result_json TEXT NOT NULL);
