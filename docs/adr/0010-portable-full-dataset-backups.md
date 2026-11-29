# Portable full-dataset backups

Use one versioned, unencrypted JSON file to transfer retained financial data, evidence, portable user settings, and operational history between Financial Life instances.
Restore the complete dataset by replacement rather than merge, which would require conflict rules for linked financial records and retained review evidence.
Keep credentials and deployment configuration local; the portable format avoids dependence on a particular database file or original machine.

Validate the complete backup before replacement and preserve valid incomplete financial data and historical review evidence.
Apply replacement completely or keep the original dataset, including after interruption.
Retain one validated local recovery copy of the dataset before the most recent successful replacement, so a mistaken replacement remains recoverable without introducing merge rules or a multi-version archive.
