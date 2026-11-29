CREATE TABLE allocation_configuration (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  account_ids TEXT NOT NULL CHECK (json_valid(account_ids)),
  targets TEXT NOT NULL CHECK (json_valid(targets))
);
