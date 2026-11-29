# Reports Charts Implementation Plan

> **For agentic workers:** Use executing-plans to implement this plan task by task. Steps use checkbox syntax for tracking.

**Goal:** Implement the four agreed Reports sections with shared filters, truthful partial values, and independent disclosures.

**Architecture:** Keep the existing report APIs and financial replay. Add pure client-side aggregation with decimal.js, then render it with the existing Recharts and native disclosure patterns.

**Tech Stack:** Existing TypeScript, React, decimal.js, Recharts, node:test, and Playwright. No new dependencies.

**Spec:** [Reports design](../specs/2026-11-27-reports-design.md)

## Global constraints

- Preserve existing user changes in Reports and its browser tests, including endpoint-specific missing-observation explanations.
- Use decimal arithmetic for sums and percentages. Convert to native numbers only for chart geometry.
- Keep the overview and warnings visible outside disclosures. Retain each disclosure's state during filter updates.
- Follow the existing Calm Ledger design and retain the current responsive breakpoint.
- Use the existing APIs. No backend or database changes are required.

## Review focus

- Same instrument in multiple accounts: combine values and remaining costs without averaging account costs together.
- Negative cash offset inside a positive account total: allocation percentages must still be unavailable.
- One unknown member of a group: show a labelled partial amount and no complete group or portfolio percentage.
- Missing cash with complete investment prices: investment profit/loss remains available.
- Calendar boundaries and filter updates: leap-day ranges are valid; stale requests cannot replace newer applied reports or reset disclosures.

## Task 1: Financial groups and date shortcuts

**Files:** Create `client/report-data.ts` and `tests/report-data.test.ts`.

**Interfaces:** Export `allocationGroups(report: HoldingsReport, grouping: AllocationGrouping)`, `instrumentProfitLoss(report: HoldingsReport)`, and `reportRange(preset: RangePreset, today: Date)`.

- [x] Write meaningful failing tests for shared instruments, partial groups, negative balances, exact sums, closed holdings, and leap-day shortcuts.
- [x] Run `node --test tests/report-data.test.ts`; confirm the new interfaces are missing.
- [x] Implement decimal-based grouping and local calendar ranges. Keep closed holdings out of charts.
- [x] Run the focused tests and type checking; require zero failures.

## Task 2: Reports page and disclosures

**Files:** Modify `client/Reports.tsx`, `client/styles.css`, and `tests/browser/reports.spec.ts`. Create `client/ReportCharts.tsx` for the chart and grouped-table views.

**Interfaces:** Consume the Task 1 exports and the existing report response types. Keep the request sequencing guard and apply filters together.

- [x] Write a failing browser workflow for the 12-month default, date shortcuts, section defaults, shared filters, partial values, and retained disclosure state.
- [x] Run the new workflow and confirm it fails on the missing interface.
- [x] Implement the visible overview, all four report disclosures, shared date shortcuts, allocation views, signed bars, exact-value tables, and source observations.
- [x] Adapt existing browser workflows to open the newly collapsed detailed records. Preserve their financial and endpoint-warning assertions.
- [x] Run the complete report browser suite and inspect desktop and narrow-screen captures.

## Task 3: Final validation and documentation

**Files:** Update `README.md` and this plan with actual results.

- [x] Run `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e`.
- [x] Review the connected financial grouping code and UI against the spec; fix material issues and rerun affected checks.
- [x] Record verification results and explain the new reports in README.

## Execution notes

- Baseline: 95 Node/API tests passed.
- Work continues in the existing checkout on `codex/reports-charts`, preserving the uncommitted report fixes and design documents.
- The user instructed implementation with “go”. Execute in this session; leave changes uncommitted for review.

- Financial grouping checks: six new tests passed after the expected missing-module failure.
- Reports browser checks: nine workflows passed after the expected old date-default failure.
- Independent review found the missing recorded quote in detailed holdings. Its new assertion failed against the old price-date cell, then passed after adding the quote and quotation basis.
- Visual review: desktop and 390px captures inspected. Charts fit the available width; wide tables retain horizontal scrolling.

## Final verification

- `npm run typecheck`: passed.
- `npm test`: 101 passed, zero failures.
- `npm run build`: passed.
- `PLAYWRIGHT_BROWSERS_PATH=/private/tmp/financial-life-browsers npm run test:e2e`: 56 passed, zero failures on the final implementation.
- Independent review: one material finding, recorded quote missing from source details; fixed and verified with a failing-then-passing browser assertion.
- `git diff --check`: passed. Documentation links validated.
- TokenSave sync succeeded on `codex/reports-charts`. Changes remain uncommitted; existing user changes were retained.
