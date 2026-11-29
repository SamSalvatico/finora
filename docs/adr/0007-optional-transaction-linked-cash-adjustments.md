# Preserve cash observations when applying optional transaction adjustments

For F02, keep cash snapshots as independent end-of-day observations and record optional transaction effects as linked cash adjustments.
Calculate cash from the latest eligible snapshot plus adjustments dated strictly after it; a later snapshot resets the starting balance and covers all same-day transactions.
This extends [ADR 0001](0001-transactions-and-independent-cash-snapshots.md): it preserves observed history and prevents counting transaction effects twice, while requiring a distinct calculated cash balance between observations.
