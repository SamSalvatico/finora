# CSV imports

Status: approved by the user on 2026-11-27. The implementation plan awaits review and an execution-method choice.

## Purpose and success criteria

Import initial financial history and recurring additions into the existing local tracker through five documented CSV formats: accounts, instruments, cash snapshots, investment transactions, and price observations. Files may contain at most **300 data rows**. Use a straightforward implementation; performance optimization is not a current priority.

Success means that a user can understand every column from the UI, prepare a file from a downloadable template, review its normalized contents and proposed changes, resolve potential duplicates, and save the file atomically. Re-importing identified records must be predictable, and retrying a save after a timeout must never insert its records twice.

## Domain boundaries

- All financial amounts are EUR. Blank currency means EUR; explicitly non-EUR data is rejected. No currency conversion is introduced.
- Investment transactions remain `buy`, `sell`, and `redemption`. They reconstruct holdings and do not automatically alter recorded cash. Deposits, withdrawals, dividends, transfers, and corporate actions are outside these transaction imports.
- Cash snapshots remain independent dated balances. Importing EUR 10,000 cash and a EUR 2,000 purchase on the same date leaves recorded cash at EUR 10,000.
- Instruments describe identity, asset type, and quotation convention. Dated market prices belong in the separate Prices CSV. A transaction quote does not create a price observation.
- Valid transactions may be imported before prices or cash snapshots exist. Existing report rules continue to show incomplete valuations.
- Users convert source exports to the documented templates. Arbitrary broker formats, interactive column mapping, and a combined multi-file import are outside this version.

The [glossary](../../../GLOSSARY.md), [financial model](../../design.md), and [independent cash snapshot decision](../../adr/0001-transactions-and-independent-cash-snapshots.md) remain authoritative for the existing financial rules.

## CSV contracts

Required headers must be present, and every required cell must be populated. Optional columns may be omitted or left blank. Columns may appear in any order. Downloadable templates include all supported headers in the order shown below.

| CSV type | Required columns | Optional columns |
| --- | --- | --- |
| Accounts | `name`, `institution`, `kind` | `id`, `tracking_start`, `tracking_end` |
| Instruments | `name`, `asset_type`, `quotation` | `id`, `isin` |
| Cash snapshots | `date`, `account`, `balance` | `currency` |
| Transactions | `date`, `account`, `instrument`, `action`, `quantity`, `quote` | `fee`, `actual_total`, `note`, `transaction_ref`, `currency` |
| Prices | `date`, `instrument`, `quote` | `currency` |

Cash snapshots retain `date`; instruments retain `quotation` without an additional quotation date or initial-price field.

### Accounts

| Column | Meaning, allowed values, and blank behavior | Example |
| --- | --- | --- |
| `name` | Required account entry name. Separate accounts at one institution need distinct names. | `Main brokerage` |
| `institution` | Required bank or broker label. | `Example Broker` |
| `kind` | Required: `bank` or `broker`. | `broker` |
| `id` | Optional existing internal account ID, used to disambiguate identity. Blank uses the name; new accounts receive generated IDs. An unknown supplied ID is an error. | An existing ID shown by the app |
| `tracking_start` | Optional first date on which reports include the account, in ISO format. Blank is an open boundary for a new account. | `2020-01-01` |
| `tracking_end` | Optional last date on which reports include the account, in ISO format. Blank is an open boundary for a new account. | `2025-12-31` |

Tracking boundaries govern report inclusion; they do not replace the dates of imported records. When both boundaries are supplied, start must be on or before end. For an existing account, omitted or blank optional fields are unspecified and preserve the stored values.

### Instruments

| Column | Meaning, allowed values, and blank behavior | Example |
| --- | --- | --- |
| `name` | Required investment name. One instrument is shared across accounts; names need not be unique. | `Example bond` |
| `asset_type` | Required: `etf`, `bond`, `certificate`, or `fund`. | `bond` |
| `quotation` | Required: `per-unit` means money per unit; `percentage` means a percentage of nominal amount. This is a convention, not a market price. | `percentage` |
| `id` | Optional existing internal instrument ID. Blank uses ISIN or name matching; new instruments receive generated IDs. An unknown supplied ID is an error. | An existing ID shown by the app |
| `isin` | Optional investment identifier, normalized to uppercase. Blank leaves a new instrument without an ISIN and is unspecified for an existing instrument. | The investment's ISIN |

A percentage quote of `98.5` on nominal quantity `10000` represents EUR 9,850 before any transaction fee. A per-unit quote of `5` on quantity `10` represents EUR 50 before fees. Market-price observations and their dates are imported separately.

### Cash snapshots

| Column | Meaning, allowed values, and blank behavior | Example |
| --- | --- | --- |
| `date` | Required date on which the balance was observed, in ISO format. | `2026-11-27` |
| `account` | Required existing account name or internal ID. | `Main brokerage` |
| `balance` | Required recorded cash balance. Zero and negative amounts are valid. | `10000.00` |
| `currency` | Optional currency declaration. Blank means EUR; non-EUR values are rejected. | `EUR` |

The snapshot is a balance on that date, not a cash movement. One snapshot exists per account/date.

### Transactions

| Column | Meaning, allowed values, and blank behavior | Example |
| --- | --- | --- |
| `date` | Required investment transaction date, in ISO format. | `2026-11-27` |
| `account` | Required existing account name or internal ID. | `Main brokerage` |
| `instrument` | Required existing instrument ISIN, unambiguous name, or internal ID. | `Example bond` |
| `action` | Required: `buy`, `sell`, or `redemption`. | `buy` |
| `quantity` | Required positive unit quantity, or positive nominal amount for a percentage-quoted instrument. | `10000` |
| `quote` | Required nonnegative transaction price using the instrument's quotation convention. | `98.5` |
| `fee` | Optional nonnegative EUR fee; blank or omitted means zero. | `7.00` |
| `actual_total` | Optional nonnegative EUR settlement total: total paid for a purchase or received for a disposal. Includes the effect of the fee and overrides the calculated settlement total. Blank uses the calculation from quantity, quote, and fee. | `9857.00` |
| `note` | Optional transaction note; blank means no note. Standard CSV quoting permits commas and line breaks. | `Monthly purchase` |
| `transaction_ref` | Optional stable user-supplied reference, unique within the account. Keep it unchanged across recurring files. Blank requires review of financial matches. | `execution-000123` |
| `currency` | Optional currency declaration. Blank means EUR; non-EUR values are rejected. | `EUR` |

Quantities and amounts retain decimal precision. Actual totals must not have the fee applied twice. The quote remains required even when an actual total is provided. Existing field-length and financial validation remain in force.

### Prices

| Column | Meaning, allowed values, and blank behavior | Example |
| --- | --- | --- |
| `date` | Required market-price observation date, in ISO format. | `2026-11-27` |
| `instrument` | Required existing instrument ISIN, unambiguous name, or internal ID. | `Example bond` |
| `quote` | Required nonnegative market price following the instrument's quotation convention. | `99.25` |
| `currency` | Optional currency declaration. Blank means EUR; non-EUR values are rejected. | `EUR` |

One observation exists per instrument/date and is shared across accounts holding the instrument. Its observation date is not necessarily today.

## Parsing and normalization

- Parse UTF-8 CSV on the server, accepting an optional BOM, LF or CRLF line endings, quoted commas, escaped double quotes, and quoted multiline values.
- Header names use the exact documented spelling. Reject missing required headers, unknown headers, duplicate headers, malformed quoting, and records with an incorrect number of fields.
- Ignore completely blank records. Require at least one data record and reject a file containing more than 300 data records before applying skip decisions. Quoted line breaks do not create extra records.
- Dates must be real calendar dates in `YYYY-MM-DD` form. Numbers use dot decimals without thousands separators. Financial comparisons use decimal arithmetic; `1` and `1.00` compare equal.
- Trim outer whitespace on ordinary field values; preserve note text. Normalize ISIN to uppercase. Currency declarations are trimmed and compared as uppercase currency codes.
- Transaction references are trimmed, case-sensitive text. Preserve leading zeros: `000123` is different from `123`. A blank reference is absent.
- Required entity references must be populated on every row. Do not inherit selected UI context or a preceding row's account or instrument.
- Reuse existing field-length and request-size validation, returning a clear upload error when exceeded. The design adds a 300-row bound and no performance-oriented infrastructure.

## Identity and metadata matching

Record references resolve only to existing entities. Account references accept a unique name or internal ID. Instrument references accept an ISIN, unambiguous name, or internal ID. IDs are case-sensitive; names and ISIN match case-insensitively. If a reference could denote multiple entities, require a less ambiguous reference instead of guessing. Unknown references block the entire file.

Metadata imports use these identity rules:

1. Match accounts by supplied existing ID, otherwise by name.
2. Match instruments by supplied existing ID, otherwise by supplied ISIN, otherwise by an unambiguous name. A new ISIN can create a distinct instrument even when another instrument has the same name.
3. A supplied unknown internal ID is an error. Contradictory identifiers block import.
4. Missing entities receive generated IDs. Existing entities are never updated by import.
5. Matching metadata with identical supplied values is skipped. Blank or omitted optional metadata fields mean unspecified: preserve stored values and compare only populated fields.
6. Conflicting supplied metadata blocks the file. Correct it explicitly in the app, then upload and review again. Case-only name or ISIN differences do not create another entity or change its stored display spelling.

These rules also apply to collisions among rows of the same file. Pending creations participate in matching so that repeated metadata is not inserted twice. Contradictory rows cause errors.

## Repeated records and duplicate review

### Cash snapshots and prices

The key is account/date for cash snapshots and instrument/date for prices. An identical normalized value is skipped, including repeated identical rows within the same file. Different values at the same key block import and require explicit correction in the app. Import never overwrites an observation.

### Transactions with a reference

The reference identifies one transaction within its resolved account. Identical normalized contents under the same reference are skipped; different contents cause a conflict. Equality includes the note and whether an actual total was supplied, while numeric spellings are normalized. Repeated references within the same file follow the same rules.

Different nonblank references identify separate transactions even when all financial details match. For rows still eligible for creation after reference-based skips or conflicts, apply potential-duplicate review when at least one member of a financial match has no reference.

### Transactions without a reference

A potential financial duplicate has the same resolved account, instrument, date, action, quantity, quote, fee, and optional actual total. Notes are excluded from this financial-match check. Check both existing records and rows within the file.

Every potential duplicate requires an explicit skip-or-keep choice before save. Keeping a row creates a separate transaction; skipping leaves the existing record unchanged and does not attach an incoming reference to it. Existing errors cannot be bypassed by skipping arbitrary invalid rows: only potential duplicates expose this choice. Automatically identified identical records remain visibly skipped in preview.

### Later corrections

The ordinary transaction editor displays and permits editing the optional reference. Editing other fields retains the reference. Enforce reference uniqueness within an account across every creation and edit path, including changes of account. A later CSV using that reference with old transaction details or an old note conflicts instead of undoing the correction.

Existing transactions migrate with no reference. See [the transaction-reference ADR](../../adr/0004-optional-transaction-references-for-csv-imports.md).

## Holding histories and order

Reuse the existing weighted-average cost and historical holding validation. Replay complete affected histories, including later existing transactions, before committing. Reject any sequence with a sale or redemption exceeding recorded quantity; users must supply missing historical purchases rather than relying on synthesized opening holdings.

For each account/instrument/date, newly created transactions append after the existing same-day transactions and follow CSV row order. Skipped rows do not acquire an order. Reports retain their existing end-of-day semantics. Corrections requiring another within-day order use the app's existing reorder controls.

## Import UI and workflow

Add a dedicated **Import** screen alongside the existing entry and metadata screens.

1. Select one of the five CSV types. Show its column guide and a downloadable template before choosing a file.
2. Upload a file. Parse and validate it on the server without writing domain records.
3. Show normalized row contents, resolved entity names, and a disposition for each row: create, skip, potential duplicate requiring a decision, or error. Include row/column-specific error messages and counts of records to create or skip.
4. Resolve potential duplicates with explicit keep/skip choices. Refresh server review when those choices change so that holding validation reflects the rows selected for creation. Save remains unavailable while any errors or undecided duplicates remain.
5. Save the reviewed file atomically. Display the confirmed counts on success. If every row is skipped, report a successful import with zero creations.

Users correct data errors in the original CSV and upload it again; preview does not introduce an editable data grid. A different file or import type invalidates the old preview and decisions. Preserve the current draft and its decisions on save errors. Prevent repeated clicks while saving and keep a timed-out save retry tied to the same import identity.

Accounts and instruments must be created before records that reference them. Explain the initial setup order in the UI. Missing price or cash observations do not block otherwise valid transactions.

### Clear explanations for every column

The selected CSV type's guide remains accessible during preview. Present each column's exact header, business meaning, required or optional status, allowed format or values, blank behavior, and an example. Use the five contract tables above as the content requirements.

Make the distinction between `quotation` and `quote` explicit. Include the per-unit and percentage examples, quantity versus nominal amount, independent cash balances, settlement totals including fees, and reference-free duplicate review. Show ISO date and dot-decimal examples and explain CSV quoting. Make existing account and instrument IDs available alongside their names for users who need an unambiguous reference. Required guidance must be visible text rather than relying solely on hover tooltips.

Use shared format definitions for the UI column guides, downloadable template headers, and server column contracts so their names and requirements stay aligned. Keep application-internal processing details out of user instructions.

## Application structure and save integrity

Use server-side parsing and validation for a single authoritative interpretation of the file. Browser-side parsing followed by server validation was considered; server parsing fits the existing local Fastify app and the small file limit. Handle preview and save synchronously through ordinary application requests.

Keep a small CSV adapter responsible for column contracts, parsing, and normalization. Reuse existing domain validation and financial calculations for the normalized records. Keep the import-specific create/skip/conflict policy distinct from existing TSV paste behavior so the new repeat-import rules do not silently alter paste semantics.

Expose preview and commit operations through the existing JSON API and local write protections. Preview returns server-derived normalized rows, resolutions, decisions required, and a review marker. Commit submits the original import contents, the reviewed marker, duplicate choices, and a stable save identity.

At commit, resolve and validate again within the database transaction. If current data changes the reviewed resolutions, dispositions, duplicate decisions, or financial validity, reject the save and require a refreshed review. Never silently substitute a changed result for the preview the user approved. Ordinary failures leave no partial records and preserve the draft.

### Retry-safe saves

Give a logical save a stable random identity. Persist a small receipt containing that identity, a fingerprint of the import contents and decisions, and the committed result in the same SQLite transaction as the imported records. A retry with the same identity and contents returns the original result without inserting anything again, including reference-free transactions. Reusing the identity with different contents is an error.

Check for an already committed matching receipt before treating the retry as a fresh import. A new upload starts a new logical import and goes through the ordinary repeat/duplicate rules. The receipt is sufficient for retry safety; retaining complete uploaded files or introducing an import job system is unnecessary.

### Persistence changes

Add a nullable transaction-reference field through an incremental migration, with account-scoped uniqueness for nonblank references. Preserve existing transaction IDs, orders, and financial values. Existing rows have no reference. Update transaction creation/edit contracts and the editor consistently so other mutations preserve references and enforce uniqueness.

Add durable save receipts for the retry behavior described above. New transaction-reference validation belongs with shared record mutation rules; file parsing and import disposition rules belong to the CSV import flow.

## Verification

Use focused automated checks and existing application checks appropriate to these changes. No performance benchmarks are required for this version.

- Verify all five column sets, arbitrary header order, optional fields, clear column-guide content, and downloadable template consistency.
- Cover BOMs, line endings, escaped quotes, multiline notes, blank records, malformed CSV, missing/unknown/duplicate headers, missing required cells, strict dates and decimals, and acceptance of 300 records versus rejection of 301.
- Verify account/instrument matching, ambiguous names, contradictory IDs/ISINs, distinct same-name investments, unspecified optional metadata, and no silent metadata updates or entity creation from record imports.
- Verify identical snapshot/price skips and conflicting collisions, both within a file and against stored data.
- Verify reference-based transaction skips/conflicts, distinct references with equal financial details, reference-free duplicate choices, comparisons involving existing manual transactions, and note-sensitive reference conflicts.
- Verify same-day append order, oversell rejection, later-history replay, weighted-average calculations, and independence of cash snapshots.
- Verify fresh save-time validation, rollback when any row fails, explicit review after relevant data changes, all-skipped results, and retry safety after a committed response is lost, including a process restart.
- Verify migration of existing records, optional reference editing and preservation, account-scoped uniqueness across mutation paths, and continued entry/paste behavior.
- Verify the UI workflow for choosing a type, understanding columns, uploading, reviewing errors, choosing duplicate dispositions, saving, and retrying while retaining the draft.

## Review handoff

The user approved this specification. The [implementation plan](../plans/2026-11-27-csv-imports.md) is ready for review and selection of an execution method. Product implementation has not started in this worktree.
