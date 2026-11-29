# Table Filtering and Sorting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Add consistent filtering and sorting to the ten saved-record and report tables, with independent resets and navigation retention.

**Architecture:** Keep existing native tables, editors, and financial calculations. Add a pure query module, an application-lifetime query state owner, shared controls, and table-specific definitions. No new dependency or backend endpoint is needed.

**Tech Stack:** React 19, TypeScript, decimal.js, node:test, Playwright, existing CSS tokens.

**Spec:** [Approved design](../specs/2026-11-29-table-filtering-sorting-design.md)

**Execution:** Complete in the current checkout. Native execution was approved by the user.

## Global Constraints

- Combine different filters with AND; selected values within a filter use OR.
- Use inclusive date/number bounds, exact decimal comparisons, and Missing/Present.
- Invalid input retains the field's last valid criterion; other valid fields still update.
- Allow one active sort column; cycle ascending → descending → default.
- Missing values sort last in both directions; ties preserve source default order.
- Reset filters affects one table's search, applied filters, drafts, and errors; it preserves sort.
- Retain state during navigation; reset after a full page reload.
- Local report filters never change totals, charts, percentages, or completeness warnings.
- Disable Earlier/Later for active table filters, search, or custom sort.
- Target hundreds to a few thousand rows; exclude pagination and virtualization.
- Preserve Calm Ledger tokens, native tables, existing breakpoints, and horizontal table scrolling.
- Exclude import, paste, automatic-pricing review tables, and the structural entry form table.
- Preserve existing uncommitted report changes. Do not stage them as unrelated changes. If a feature change cannot be committed separately from that work, leave it uncommitted for review.
- After every successful commit, run tokensave sync in the same checkout and confirm success before continuing.

## Review Focus

1. A decimal such as 100000000000000000000.01 must remain distinct from a nearby amount despite rounded display text.
2. Loading, failed loading, and Not applicable must never become Missing observations.
3. A selected choice outside a new report scope must remain visible in the filter summary and give zero matches.
4. An edited record that stops matching must retain filters, explain its disappearance, and return focus to a stable action.
5. Resetting filters with a custom sort must keep that sort and keep transaction sequence actions disabled until default order returns.

## Workspace and baseline

The current checkout is a regular checkout on codex/reports-charts. The approved feature depends on uncommitted report files in this checkout. Recommend native execution here; an isolated worktree would need an explicit strategy to carry those report changes.

Baseline on 2026-11-29: Node v26.13.0; npm run typecheck passed; npm test passed (101 tests). Recheck only if source changes before execution.

The user approved this plan and native execution in the current checkout before production code changes.

## File responsibilities

| File | Responsibility |
| --- | --- |
| client/table-query.ts | Pure query types, validation transitions, matching, ordering, and resets |
| client/TableControls.tsx | Query state provider, table hook, controls, and sortable header |
| client/entry-table.ts | Entry definitions and shared effective settlement accessor |
| client/metadata-tables.ts | Account/instrument definitions and observation availability |
| client/report-tables.ts | Holdings, cash, wealth, allocation, and profit/loss definitions |
| client/App.tsx | Mount the state provider above pages |
| client/Entry.tsx | Consume entry views; preserve full sequence source and editor behavior |
| client/Metadata.tsx | Consume independent account/instrument views |
| client/Reports.tsx, client/ReportCharts.tsx | Apply local queries only at table rendering |
| client/styles.css | Scoped controls, sort affordances, wrapping, and focus styles |
| tests/table-query.test.ts, tests/table-definitions.test.ts | Exact query/state behavior and domain accessors |
| tests/browser/table-filters.spec.ts | Cross-page interaction, retention, resets, accessibility, and report boundary |

## Shared interfaces

Define these in client/table-query.ts. Later tasks consume these names unchanged.

- TableValue: string | number | boolean | null | typeof UNAVAILABLE. Export UNAVAILABLE as a symbol for unresolved/not-applicable observations.
- TableChoice: { value: string | null; label: string }. A null choice means Unassigned and cannot collide with a record ID.
- TableFilter: { mode: "any" | "values" | "range" | "missing" | "present"; values?: TableChoice[]; min?: string; max?: string }. Applied ranges contain canonical values; draft ranges contain user text.
- TableState: { search: string; filters: Record<string, TableFilter>; drafts: Record<string, TableFilter>; errors: Record<string, string>; sort: { field: string; direction: "asc" | "desc" } | null }.
- TableField<Row>: { id: string; label: string; type: "text" | "decimal" | "date" | "choice"; value: (row: Row) => TableValue; sortValue?: (row: Row) => TableValue; filterable?: boolean; sortable?: boolean; nullable?: boolean; options?: readonly TableChoice[]; unit?: string }.
- TableDefinition<Row>: { id: string; label: string; fields: readonly TableField<Row>[]; search: (row: Row) => readonly (string | null | undefined)[] }.
- emptyTableState(): TableState.
- updateTableFilter<Row>(definition: TableDefinition<Row>, state: TableState, fieldId: string, draft: TableFilter): TableState.
- queryRows<Row>(rows: readonly Row[], definition: TableDefinition<Row>, state: TableState): Row[].
- cycleTableSort(state: TableState, fieldId: string): TableState.
- resetTableFilters(state: TableState): TableState.
- hasTableFilters(state: TableState): boolean.

Store selected labels with values so selected choices remain understandable after source scope changes. Apply search to each configured text value, rather than searching rounded cell HTML.

---

### Task 1: Exact query and state transitions

**Files:** Create client/table-query.ts and tests/table-query.test.ts.

**Interfaces:** Produces the Shared interfaces above. Consumes parseDate and parseDecimal from shared/input.ts and decimal.js.

- [x] Write failing node:test cases using a typed fixture. Assert AND/OR composition, substring matching, inclusive one-sided/equal bounds, decimal comma input, zero versus null, and invalid calendar/range rejection.
- [x] Add exact assertions: ascending decimal values ["2", "10", "100000000000000000000.01", "100000000000000000000.02", null]; descending keeps null last; equal keys retain source order; the source array remains unchanged.
- [x] Assert an invalid new range preserves the prior applied field and records an error, a valid change to another field still applies, and Reset filters clears drafts/errors/search but retains sort.
- [x] Assert UNAVAILABLE fails Missing/Present/range criteria and does not pass as zero; selected choice labels survive when available options change.
- [x] Run node --test tests/table-query.test.ts. Confirm failure for the missing implementation before writing production code.
- [x] Implement the declared interfaces. Compile valid draft values with existing parsers. Use exact decimal comparison, canonical dates, stable default-index ties, and explicit missing placement before direction reversal.
- [x] Run node --test tests/table-query.test.ts and npm run typecheck. Confirm both pass.
- [x] Commit this task's files only, then run tokensave sync and confirm success.

### Task 2: Shared controls and saved-record tables

**Files:** Create client/TableControls.tsx, client/entry-table.ts, tests/table-definitions.test.ts, and tests/browser/table-filters.spec.ts. Modify client/App.tsx, client/Entry.tsx, and client/styles.css.

**Interfaces:**
- TableStateProvider({ children }: { children: ReactNode }) owns a map keyed by definition.id.
- TableView<Row>: { rows: Row[]; total: number; state: TableState; setSearch: (value: string) => void; setFilter: (fieldId: string, draft: TableFilter) => void; resetFilters: () => void; resetSort: () => void; toggleSort: (fieldId: string) => void; active: boolean }.
- useTableView<Row>(definition: TableDefinition<Row>, source: readonly Row[]): TableView<Row>. Export TableView from the controls module.
- TableControls<Row>(props: { definition: TableDefinition<Row>; view: TableView<Row>; reportOnly?: boolean }).
- SortHeader<Row>(props: { field: TableField<Row>; view: TableView<Row>; children: ReactNode; className?: string }) renders a th containing a button, with aria-sort on the th.

- [x] Write the initial browser scenario against Saved transactions: search controls exist, Filters opens, an invalid range explains its prior criterion, Reset filters preserves custom order, and Restore default order clears it. Use scoped accessible names such as Search saved transactions and Saved transactions Quote minimum.
- [x] Run npx playwright test tests/browser/table-filters.spec.ts. Confirm it fails because controls do not exist.
- [x] Read the impeccable craft-floor reference immediately before UI edits. Mount the provider above all page components. Implement controls against the shared interfaces; complete Entry integration in this same task before its test gate.
- [x] Render matching counts with aria-live="polite" and aria-atomic="true", without adding a second role=status that makes existing save-status assertions ambiguous.
- [x] Use native inline details, labelled inputs, and checkbox groups. Selected absent options remain available from stored labels. Filter summaries show applied criteria and individual remove buttons. Keep Reset filters visible, including for invalid drafts.
- [x] Add scoped CSS using existing tokens; wrap controls without changing the breakpoint. Keep sort buttons identifiable, keyboard accessible, and correctly aligned for numeric headers.
#### Saved-record integration

**Interfaces:**
- entryTable(kind: EntryKind, accounts: readonly Account[], instruments: readonly Instrument[]): TableDefinition<Transaction | Price | CashSnapshot>.
- effectiveSettlement(row: Transaction, instruments: readonly Instrument[]): string, shared by the table cell and query accessor.

- [x] Write failing definition tests for transaction settlement fallback, percentage quotations, explicit zero total, reference presence, and name/ID search. Assert the same exact amount is used by the renderer and filter accessor.
- [x] Extend the browser scenario to cover independent state for all three entry kinds, navigation retention/reload reset, and an edit that leaves the current result set with the agreed message and stable focus.
- [x] Add a browser assertion that filtering disables Earlier/Later, Reset filters with a remaining custom sort keeps them disabled, and Restore default order restores the existing complete-sequence behavior.
- [x] Run targeted tests and observe the missing-definition failures before implementation.
- [x] Implement the approved field matrix. Keep records as the complete source for editor emptiness, sequence changes, and save validation; use view.rows only for table rendering.
- [x] Extract the existing effective settlement expression without changing its financial behavior. Preserve source errors, loading, editor drafts, and saved-row focus recovery.
- [x] Run node --test tests/table-query.test.ts tests/table-definitions.test.ts and npx playwright test tests/browser/table-filters.spec.ts tests/browser/entry.spec.ts.
- [x] Commit only separable task-owned files and passing browser scenarios. Leave changes overlapping earlier CSS/test work uncommitted. Run tokensave sync after any successful commit.

### Task 3: Accounts and instruments

**Files:** Create client/metadata-tables.ts. Modify client/Metadata.tsx. Extend tests/table-definitions.test.ts and tests/browser/table-filters.spec.ts.

**Interfaces:**
- ObservationContext: { loading: boolean; failed: boolean; snapshots: Readonly<Record<string, string>>; prices: Readonly<Record<string, string>> }.
- accountTable(accounts: readonly Account[], observations: ObservationContext): TableDefinition<Account>.
- instrumentTable(instruments: readonly Instrument[], accounts: readonly Account[], observations: ObservationContext): TableDefinition<Instrument>.

- [x] Write failing tests: cash-less accounts return UNAVAILABLE for latest snapshot; loading/failure return UNAVAILABLE; a loaded absent observation returns null; zero-like identifiers are not missing.
- [x] Write a browser case proving account and instrument resets are independent. Select an optional broker plus Unassigned and assert OR behavior; verify CSV ID disclosures and edit controls remain usable.
- [x] Run targeted tests and confirm the new failures before implementation.
- [x] Implement metadata definitions and independent hooks. Use source collections for editor-open decisions. On metadata saves, report when the saved record no longer matches its table.
- [x] Treat Tracking dates header's primary sort value as tracking start; label that sort action clearly. Name / ISIN sorts by name. Do not treat unavailable observations as Missing.
- [x] Run node --test tests/table-definitions.test.ts and npx playwright test tests/browser/table-filters.spec.ts tests/browser/metadata.spec.ts.
- [x] Commit only this task's changes, preserving pre-existing report/metadata test edits; run tokensave sync.

### Task 4: Report detail tables

**Files:** Create client/report-tables.ts. Modify client/Reports.tsx. Extend tests/table-definitions.test.ts and tests/browser/table-filters.spec.ts.

**Interfaces:**
- holdingsTable(rows: readonly Holding[]): TableDefinition<Holding>.
- cashValuationsTable(rows: readonly CashValuation[]): TableDefinition<CashValuation>.
- wealthTable(rows: readonly WealthPoint[]): TableDefinition<WealthPoint>.

Each definition has a stable ID unrelated to the applied report scope. Holdings' Account / instrument header sorts by its visible primary instrument name.

- [x] Write failing definition tests for null cost/value/date, zero-quantity Not needed price dates as UNAVAILABLE, and complete/incomplete observations.
- [x] Write a browser scenario that searches holdings, filters wealth dates, and filters cash independently while totals, chart source data, and completeness warnings remain unchanged.
- [x] Assert a selected instrument outside a changed report account scope remains in the active summary and yields zero matches; Reset filters clears only the selected table.
- [x] Run targeted tests and observe failures before implementation.
- [x] Add three independent views. Apply queryRows only when rendering the table arrays, after report calculations and HistoryChart inputs. Add the exact report-only explanation from the approved spec.
- [x] Preserve existing report section contexts, applied report filters, loading/error behavior, and empty-source guidance. Distinguish No matching records from an empty report.
- [x] Run node --test tests/table-definitions.test.ts and npx playwright test tests/browser/table-filters.spec.ts tests/browser/reports.spec.ts.
- [x] Review this task's diff against the initial report changes. Leave overlapping source changes uncommitted unless they can be separated safely. Run tokensave sync immediately after any successful commit.

### Task 5: Allocation and instrument profit/loss tables

**Files:** Extend client/report-tables.ts. Modify client/ReportCharts.tsx. Extend tests/table-definitions.test.ts and tests/browser/table-filters.spec.ts.

**Interfaces:**
- allocationTable(rows: readonly AllocationGroup[]): TableDefinition<AllocationGroup>.
- profitLossTable(rows: readonly InstrumentProfitLoss[]): TableDefinition<InstrumentProfitLoss>.

Consume the existing exported types from client/report-data.ts. Keep one stable allocation table ID across grouping changes; preserve selected labels when a new grouping has no matching choice.

- [x] Write failing tests for percentage filters in percentage points, missing values distinct from known subtotals, and exact profit/loss sorting.
- [x] Write browser assertions that hiding an allocation row does not renormalize remaining percentages or change SignedBars; hiding a profit/loss row does not change its bars or warnings.
- [x] Run targeted tests and observe failures before implementation.
- [x] Attach local views to the two exact-value tables. Continue to compute groups, percentages, SignedBars, and warnings from complete report data.
- [x] Run node --test tests/table-definitions.test.ts tests/report-data.test.ts and npx playwright test tests/browser/table-filters.spec.ts tests/browser/reports.spec.ts.
- [x] Preserve the pre-existing untracked ReportCharts.tsx content when reviewing the diff. Leave overlapping changes uncommitted; never commit that earlier work implicitly. Run tokensave sync immediately after any successful commit.

### Task 6: Full verification and UI review

**Files:** Extend tests/browser/table-filters.spec.ts as needed. Update README.md only with the table controls' actual shipped behavior.

**Interfaces:** Consumes all ten integrated views and the approved spec's verification requirements.

- [x] Add a representative 3,000-row browser scenario. Assert complete matching counts, exact range results, usable search updates, and no dropped records. Use a measured generous interaction budget rather than a brittle per-operation microbenchmark.
- [x] Check keyboard sort cycles, error associations, focus after a hidden edit, and controls at 1440px and 390px. Ensure document width does not overflow; table scrolling remains available.
- [x] Run npm run typecheck, npm test, npm run build, and npm run test:e2e. Record exit codes and test totals.
- [x] Capture and inspect the shipped controls using the impeccable screenshot workflow. Batch fixes for clipping, focus visibility, and unreadable active summaries; preserve existing visual authority.
- [x] Run the impeccable detector once on changed UI files. Send screenshots, the approved spec, inherited DESIGN.md, and detector findings to the required fresh finish reviewer. Resolve material findings and verify corrections.
- [x] Complete the chosen execution workflow's whole-change code review. For native execution, use one fresh reviewer on the most capable available model. Focus on exact decimals, source-array separation, resets, and transaction sequence protection.
- [x] Review the final diff against the approved field matrix and all ten table IDs. Confirm review tables and financial calculations were not changed.
- [x] Commit only separable feature-owned changes; keep changes that overlap earlier work uncommitted for review. Run tokensave sync after each successful commit. Report changes, test evidence, and any remaining limitations.

## Execution evidence

- Type checking, production build, and whitespace checks passed.
- All 113 unit/API tests and 64 browser tests passed after the review fixes.
- The 3,000-price browser scenario passed, including range results, keyboard sorting, and narrow controls.
- A fresh code reviewer found four issues. Each was reproduced with a failing test, then corrected: empty-source cash controls, retained choice searches, missing identity search fields, and stale selected labels.
- The independent Impeccable finish review returned ship across the six supplied desktop, narrow, expanded, invalid-input, metadata, and report captures. No material UI fixes remained.
- Existing report changes were preserved during implementation. The user then authorized committing the remaining report integration, review fixes, dependencies, and overlapping documentation/CSS/tests.
- Every successful commit was followed by a successful tokensave sync.

## Execution decisions

- Changes that overlap earlier report work were kept uncommitted until the user requested the final commit. This preserved that work during implementation, at the cost of deferred source commits.
- Add an optional field.sortValue accessor. Choice filters use record IDs while sorting uses displayed names, at the cost of one optional interface property.
- Keep native column names on sort buttons and describe the action in a tooltip. This avoids form-label collisions; the longer action description is in the tooltip.
- Treat identity-search omissions and stale current labels as functional review issues. This required two additional corrections in the single review fix pass.

No deferred code-review findings remain. The detector's font-size advisory and the design sidecar's staleness predate this feature and were left unchanged.
