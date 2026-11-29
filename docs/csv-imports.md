# CSV imports

The design interview is complete. The [CSV import specification](superpowers/specs/2026-11-27-csv-imports-design.md) consolidates the agreed five templates, 300-data-row limit, per-column UI explanations, identity and duplicate rules, atomic save workflow, and retry guarantees. The specification is approved. The [implementation plan](superpowers/plans/2026-11-27-csv-imports.md) awaits review and an execution-method choice.

Related domain documentation:

- [Glossary](../GLOSSARY.md)
- [Optional transaction references](adr/0004-optional-transaction-references-for-csv-imports.md)
- [Independent cash snapshots](adr/0001-transactions-and-independent-cash-snapshots.md)


Instrument CSVs accept optional `market`, `eodhd_ticker`, and `eodhd_exchange` columns. Ticker and exchange must both be present after resolving existing values. Blank or omitted fields preserve existing values. Confirm the listing’s quotation convention in the instrument form before fetching EODHD prices.


Investment income CSVs use `date,account,instrument,payment_type,amount,note,currency`. Payment type is `dividend` or `coupon`. The net EUR amount must be nonnegative, including zero. Note and currency are optional. Record only receipts paid separately from trade settlement totals. Matching receipts require an explicit Keep or Skip decision. Keep preserves legitimate identical payments. The existing preview, atomic commit, and safe retry behavior applies. Income imports do not change holdings or broker cash.
