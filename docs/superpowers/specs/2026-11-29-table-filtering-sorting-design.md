# Reusable table filtering and sorting

Status: approved by the user on 2026-11-29 and implemented. The implementation structure and field matrix form the agreed design. Verification evidence is recorded in the implementation plan.

## Purpose and scope

Help a person managing their own finances find records, compare values, and maintain accurate financial data.

Tables share filtering and sorting rules and controls. Each table retains its columns, row rendering, editors, and record actions. Extend the existing Calm Ledger design in DESIGN.md.

Include ten table views: transactions, price observations, cash balance snapshots, accounts, instruments, dated holdings, cash valuations, wealth observations, allocation values, and instrument unrealized profit/loss.

Exclude import, paste, and automatic-pricing review tables. Those tables contain pending edits and approval choices. The entry form's structural table is also outside scope.

## Confirmed query behavior

- Combine different filters with AND. Text search is another AND condition.
- Combine selected values within one filter with OR.
- Search uses a case-insensitive literal substring over names and identifiers.
- Date and number ranges include both bounds. An empty bound imposes no limit on that side.
- Support Missing/Present for optional values. Missing values remain distinct from zero.
- Apply valid changes immediately. No separate Apply action is required.
- Allow one active sort column. Nested AND/OR groups and multiple sort priorities are outside scope.

Example: show records from account A or account B, with a value of at least 1,000, sorted by value.

### Exact values and units

Compare underlying values at full precision with the existing decimal library. Do not compare rounded cell text, convert financial values to JavaScript numbers, or compare decimal strings as text.

Filters use the units named by the column. An allocation share filter uses percentage points, matching the visible percent label. Derived values use the same calculation as the displayed cell, before formatting. Transaction actual settlement uses the cell's existing effective amount, including its fallback when no actual total is recorded.

Validate dates using existing date helpers and input conventions. Compare valid canonical dates. Missing values fail numeric and date ranges.

### Invalid input

An invalid date, number, or reversed range produces an inline error. That field retains its last valid criterion; other valid filters continue to update immediately.

Explain that the previous criterion still applies. Active summaries and row counts describe the applied query, not an invalid draft. Reset filters clears applied criteria, drafts, and validation errors.

## Proposed field matrix

Only expose fields relevant to the table. Text search covers textual identity, including account and instrument names, ISINs, tickers, references, institutions, and record identifiers where available. Do not search formatted amounts or dates through the text field.

| Table | Choice filters | Date ranges | Number ranges | Optional-value filters |
| --- | --- | --- | --- | --- |
| Transactions | Account, instrument, action | Transaction date | Quantity, quote, fee, actual settlement | Transaction reference |
| Price observations | Instrument | Observation date | Quote | None |
| Cash balance snapshots | Account | Snapshot date | Balance | None |
| Accounts | Kind, holds cash | Tracking start, tracking end, latest snapshot | None | Tracking dates, latest snapshot |
| Instruments | Asset type, exposure, default broker, quotation convention | Latest price date | None | ISIN, pricing ticker/exchange, default broker, latest price date |
| Dated holdings | Account, instrument, asset type, exposure | Price date | Quantity, weighted-average cost, purchase cost, value, unrealized profit/loss, quote | Optional costs, values, quote, price date |
| Cash valuations | Account | Snapshot date | Balance | Balance, snapshot date |
| Wealth observations | Valuation complete/incomplete | Observation date | Investments, cash, combined valuation | Optional valuation amounts |
| Allocation values | Group | None | Recorded value, share of selected total | Value, share |
| Instrument unrealized profit/loss | Instrument | None | Purchase cost, unrealized profit/loss | Unrealized profit/loss |

Choice filters retain record IDs and show readable labels. An optional choice field can include Unassigned alongside named values. Selecting named values and Unassigned uses OR.

For date and number fields, Missing, Present, and Range are alternative criteria for that field. A range excludes missing values. Clearing a criterion restores Any. This avoids contradictory criteria on the same field.

Use the full source collection or existing metadata for choices, before local table filtering. Do not make selected choices disappear as other filters change. A choice outside the current source collection can remain selected and produce zero matches.

## Sorting

Preserve each table's existing default order:

| Table | Existing default order |
| --- | --- |
| Transactions | Date, within-day financial sequence, record ID |
| Price observations and cash balance snapshots | Date |
| Accounts and instruments | Name, record ID |
| Dated holdings | Account order, then instrument order |
| Cash valuations | Account order |
| Wealth observations | Date |
| Allocation values | Known subtotal descending, then label |
| Instrument unrealized profit/loss | Absolute known profit/loss descending, then instrument name |

Sortable headers cycle ascending → descending → default. Choosing a different column starts with ascending order. Show Restore default order while a custom sort is active.

Keep missing values last in both directions. Preserve source default order for equal sort values. Sort dates chronologically, financial values with decimal comparison, and names without case sensitivity. Never mutate the source array when sorting.

Declare each sortable column's value in its table definition. A column with multiple displayed values sorts by its named primary value. Multi-value observation summaries, action columns, and identifier disclosures do not need sort controls.

## Controls and layout

Each table has its own labelled control group:

1. A visible search field and Filters disclosure.
2. A matching-row count, such as “4 of 12 holdings”. The denominator is the table's current source collection.
3. A visible Reset filters button. It clears only that table's search and filters, preserving its sort, other tables, and report settings.
4. Visible summaries of active filters, even when the disclosure is closed. Provide an action to remove an individual criterion.
5. Restore default order when a custom sort is active.

Extra criteria appear inline inside the disclosure. Use labelled native inputs and checkbox groups. Searchable choice lists can reuse existing picker behavior where compatible with multiple selections. No new grid or picker dependency is required.

Preserve system typography, compact fields, flat working surfaces, focus styles, and numeric alignment. On narrow screens, wrap or stack new controls. Keep the existing breakpoint and horizontally scrolling tables. A full mobile table redesign is outside scope.

Use real buttons for sort actions and expose sort state through table header semantics. Give search fields distinct accessible names. Connect errors to fields, preserve keyboard focus when results change, and make matching counts available as polite status feedback. Do not move focus into results on every keystroke.

## Report calculation boundary

Table filters change visible rows only. Existing report controls determine totals, charts, allocation percentages, and valuation warnings. Apply local table queries after financial calculations and chart data have been derived.

Show this explanation beside report table controls: “Table filters change visible rows only. Report totals and charts stay the same.” Visible-row counts may change; report completeness warnings remain based on the complete report scope.

Do not renormalize allocation percentages after hiding rows. Do not feed filtered holdings, cash, or observations back into chart calculations. See [ADR 0006](../../adr/0006-keep-table-filters-separate-from-report-calculations.md).

## Retention and data changes

Keep each table's state during navigation within the current visit. A full page reload restores default filters and sort. Do not add URL state, browser storage, or saved views in this version.

Preserve filters and sort after saves, deletes, refreshes, and changes to existing report controls. Reapply the query to the new source collection. Reset one table independently of every other table.

If a successful save causes the record to leave the visible result set, explain: “Saved. This record is hidden by the table filters.” Preserve existing editor draft and focus behavior. Return focus to a stable table action when a former row is no longer present.

If source records exist but none match, show “No matching records” with Reset filters. If the source collection itself is empty, retain existing add-data or unavailable-state guidance. Do not hide data-loading errors behind a no-matches message.

Missing observations are distinct from loading, failed loading, and not-applicable states. Those states must not match Missing filters as if a completed data load found no observation.

## Transaction sequence actions

Earlier/Later changes the financial transaction sequence within a complete account, instrument, and date group. Display order is a separate concern.

Disable Earlier/Later while search, applied filters, or a custom sort is active. Explain: “Reset filters and restore default order to change transaction sequence.” Keep the full record collection as the source for sequence changes. Never pass filtered or visually sorted rows into the reorder operation.

## Proposed implementation structure

Use four small responsibilities:

- A pure query module evaluates configured criteria and produces a filtered, stably sorted view of source rows. It does not load data or calculate financial reports.
- An application-lifetime state owner stores queries and filter drafts by stable table ID. It survives page unmounts and resets on reload.
- Shared controls render search, configured filter inputs, applied summaries, matching counts, and reset actions.
- Per-table definitions supply field accessors, labels, choices, units, missing-value rules, and sort values. Existing table markup consumes the resulting rows.

Reuse existing input/date helpers, metadata lookups, decimal support, and native table markup. Keep state above page components because their current mount lifetimes differ.

This avoids copying query logic into each page. It also avoids replacing all rendering with a grid framework, which would expand scope and complicate editors and row actions. New backend query APIs are unnecessary for the confirmed volume.

## Scale and validation

Target hundreds to a few thousand rows per table. Query the complete loaded collection in the browser. Pagination, virtualization, and server-side query execution are outside this version.

During implementation, verify:

- AND across filters, OR within selections, substring search, inclusive bounds, and missing values distinct from zero.
- Decimal precision, derived displayed amounts, percentage units, chronological dates, missing values last, and stable sort ties.
- Invalid drafts retaining the last valid field criterion while other criteria update.
- Independent resets, default-order restoration, navigation retention, and reload reset.
- Report totals, charts, allocation percentages, and completeness warnings unchanged by local table queries.
- Earlier/Later disabled for filtered or custom-sorted views; complete sequence behavior unchanged in the default view.
- Edits that hide rows, deleted records, no matches, an empty source, and loading failures.
- Keyboard use, accessible sort/error states, and controls at desktop and narrow widths.
- A representative collection of a few thousand rows without dropped records or unusable input delay. Measure a limitation before choosing pagination or another execution model.

Extend existing browser coverage for Entry, Metadata, and Reports. Keep comparison and filter logic covered by focused unit tests. Run relevant repository checks before reporting implementation complete.

## Review status

All product questions from Q1 through Q15 are answered. The user confirmed the scope, query behavior, reset rules, report boundary, sequence safeguards, volume, error behavior, retention, and responsive approach.

The user confirmed shared understanding with “go” on 2026-11-29, then approved native execution of the implementation plan. Implementation and review are complete.
