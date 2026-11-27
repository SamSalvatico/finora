# EODHD Price Imports Implementation Plan

> **For agentic workers:** Use the executing-plans skill to implement this plan task by task. The approved design remains authoritative.

**Goal:** Fetch and review dated EODHD closes for configured instruments, then save selected observations safely.

**Architecture:** Extend the existing instrument model and CSV path; add a server-side EODHD retrieval and review flow with durable last-success state, and a dedicated React page. Reuse SQLite transactions and the existing import review patterns for stale-state checks and retry safety.

**Tech Stack:** TypeScript, Fastify, SQLite, React, Node test runner, Playwright.

**Spec:** [Approved EODHD price import design](../specs/2026-11-27-eodhd-price-import-design.md).

## Global constraints

- No new dependencies. Provider key stays server-side and out of logs.
- Exact-date ordinary close; verified compatible EUR quotation only; no FX or guessed scaling.
- Backend enforces configurable seven-calendar-day spacing from the last successful fetch; retained results survive restart.
- Existing observations change only after explicit review and replacement selection; selected changes commit atomically.

## Review focus

- Currency or quote convention cannot be verified: reject rather than save an assumed value.
- Two simultaneous requests for nearby dates: enforce spacing consistently on the server.
- Lost save response or stale preview: retry safely and require renewed review of changed records.
- Listing edits and failed requests: reset only on listing change; preserve success state on failure.
- Exact seven-day boundaries, historical dates, and daylight-saving transitions: compare calendar dates.

## Task 1: Instrument metadata and CSV

**Files:** `server/migrations/007-eodhd.sql`, `server/db.ts`, `shared/contracts.ts`, `shared/imports.ts`, `server/records.ts`, `server/routes.ts`, `server/imports.ts`, `client/Metadata.tsx`, related tests and `docs/csv-imports.md`.

- [ ] Add failing tests for migration of existing databases, optional Market, paired ticker/exchange validation, metadata edit and CSV create/update with omitted fields preserved.
- [ ] Run targeted tests and verify failures describe missing behavior.
- [ ] Add nullable metadata fields and pair validation to the existing model, API, editor, CSV format and import paths. A listing change clears its retained retrieval state; a Market edit does not.
- [ ] Run targeted tests and typecheck.

## Task 2: Provider retrieval and spacing

**Files:** `server/eodhd.ts` (new), `server/migrations/007-eodhd.sql`, `server/db.ts`, `server/routes.ts`, `shared/contracts.ts`, backend tests.

- [ ] Write failing tests for `isAutomaticPriceDateAllowed(requestedDate, lastSuccessfulPriceDate, minimumGapDays)`: November 13 and 27 allowed around November 20; November 14–26 blocked; date arithmetic across DST and leap day.
- [ ] Write failing integration tests with a local provider stub for exact-date close, missing date, failure and retry, incompatible/unverifiable denomination, non-EUR, API errors and token redaction. Assert a successful result persists across database reopen even without saving a price.
- [ ] Implement one named calendar-day policy function, validate the configured gap, and persist the last successful result separately from prices. Reuse an exact retained result. Failed lookups preserve the previous success. Serialize concurrent requests so they cannot bypass spacing.
- [ ] Implement server-side individual listing lookups with bounded concurrency and explicit provider metadata validation. Reject results when currency or quotation compatibility cannot be established; never infer compatibility from exchange alone. Surface actionable per-instrument errors and missing-key status.
- [ ] Run targeted tests and typecheck.

## Task 3: Review and atomic save

**Files:** `server/eodhd.ts`, `server/routes.ts`, `shared/contracts.ts`, backend tests.

- [ ] Write failing tests for mixed successes and failures, numeric equality, showing old and new quotes, opt-in replacement, subset save, rollback, stale configuration/price, and retry after a lost response.
- [ ] Implement review and commit contracts using durable fetched results, server-side state revalidation, atomic SQLite writes, and an idempotent save receipt. Save never calls EODHD.
- [ ] Run targeted tests and verify that requests cannot forge a quote or overwrite an unapproved observation.

## Task 4: Page and end-to-end verification

**Files:** `client/App.tsx`, `client/api.ts`, `client/Metadata.tsx`, `client/Eodhd.tsx` (new), `client/styles.css`, `README.md`, Playwright tests.

- [ ] Write a failing browser test for unselected eligible instruments, select/deselect all, mixed preview, visible existing quote, explicit replacement and subset save; cover blocked/reused results and missing key.
- [ ] Implement the page using existing UI patterns, accessible labels and keyboard controls. Display exact-date results, errors, spacing reasons, retained results and current values. Re-review stale results without a provider call when applicable.
- [ ] Document environment configuration, provider plan and denomination limitations, manual entry, and date-spacing examples.
- [ ] Run `npm test`, `npm run typecheck`, `npm run build`, and `npm run test:e2e`; investigate failures and record results. Review the finished diff against every acceptance scenario in the spec.
