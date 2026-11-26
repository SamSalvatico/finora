# Personal Financial Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the approved local tracker for entering complete investment histories and independent cash snapshots, correcting them safely, and viewing dated holdings and financial assets.

**Architecture:** One npm package with `server/`, `client/`, and `shared/`. Fastify owns validation, SQLite writes, and decimal calculations; React owns editable drafts and renders server reports. Store source records only and replay holdings on demand; use ordinary table inputs rather than a grid framework.

**Tech Stack:** TypeScript, React/Vite, Fastify and `@fastify/static`, better-sqlite3 with prepared SQL, decimal.js, Recharts; Node test runner, Fastify.inject, and focused Playwright checks. Recheck compatible stable versions before installing.

**Spec:** [Approved design](../../design.md), [glossary](../../../GLOSSARY.md), [ADRs](../../adr/), and [dependency baseline](../../dependencies.md). The user's approval supersedes the design document's older review-status wording. This plan requires review before product implementation.

## Global Constraints

- “All financial amounts are EUR. Reject explicitly non-EUR data; FX conversion is deferred.”
- “Keep one application repository with a single package manifest and small server, client, and shared-type directories.”
- “Fastify serves the built UI and JSON API from the same origin and binds to loopback.”
- “Financial record values are decimal strings in API payloads and SQLite, not floating-point money columns.”
- “Use decimal arithmetic with 40 significant digits and half-up rounding.”
- “Cash snapshots remain independent of investment transactions.” (User requirement.)
- “Transaction order is by date and explicit within-day order for each account/instrument holding.”
- “Save a validated batch in one SQLite transaction.”
- “Keep input values and focus the first erroneous field after validation failure.”
- “Choose the latest stable releases compatible with the selected Node runtime and with each other, excluding prereleases.”
- All approved deferrals remain deferred, including backup/restore, tax/income ledgers, automation, PDF reports, and return attribution. Use glossary terminology in the UI.

## Review Focus

1. Editing a transaction's account, instrument, date, or same-day position must validate both its old and new histories, including later disposals (Task 3).
2. A price, cash value, duplicate, or holding history can change between preview and save; saving must revalidate current records and preserve the draft on conflict (Tasks 3 and 6).
3. Zero, negative cash, missing observations, and observations outside tracking boundaries must not collapse into the same report state (Task 4).
4. Leap days, locale decimals, fractional cost allocation, and repeated buy/sell cycles must not introduce timezone or rounding drift (Task 2).
5. Enter during picker selection, delayed responses, and keyboard correction of pasted rows must not submit twice or lose input/focus (Tasks 5 and 6).

## File and interface map

| Files | Responsibility |
| --- | --- |
| `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `scripts/dev.mjs`, `.gitignore`, `README.md` | One package, scripts, runtime/configuration, persistent data location, operating instructions |
| `server/index.ts`, `server/app.ts` | Loopback startup and testable Fastify app, same-origin UI/API, mutation protections |
| `server/db.ts`, `server/migrations/001-initial.sql` | Connection, foreign keys, transactional versioned migrations, five domain tables |
| `shared/contracts.ts`, `shared/input.ts`, `shared/paste.ts` | API/draft types, locale normalization, fixed-column TSV parsing; no browser finance |
| `server/finance.ts`, `server/reports.ts` | Ordered decimal replay and dated valuations/comparisons |
| `server/records.ts`, `server/routes.ts` | Prepared CRUD SQL, atomic validation/writes, API schemas and errors |
| `client/main.tsx`, `client/App.tsx`, `client/api.ts`, `client/styles.css` | App shell, navigation, fetch/error handling, semantic layouts and focus styles |
| `client/Metadata.tsx`, `client/Entry.tsx`, `client/Picker.tsx`, `client/Paste.tsx`, `client/Reports.tsx` | Metadata forms, three entry views, searchable selection, paste review, reports/table/chart |
| `tests/fixtures/history.ts`, `tests/{persistence,finance,input,api,reports,paste}.test.ts` | Small connected histories and Node/API checks |
| `playwright.config.ts`, `tests/browser/{entry,paste,reports}.spec.ts` | Isolated browser verification using temporary databases |

Keep helpers local unless two consumers actually share them. No ORM, generic repository abstraction, state-management library, generated API layer, or derived-data cache.

Shared contracts use `ISODate` and `DecimalString` as strings, string IDs, `Action = 'buy' | 'sell' | 'redemption'`, `EntryKind = 'transactions' | 'prices' | 'cash'`, and `Quotation = 'per-unit' | 'percentage'`. Numeric validation is runtime validation, not a TypeScript cast. Transaction inputs carry `accountId`, `instrumentId`, `date`, `action`, `quantity`, `quote`, `fee`, nullable `actualTotal`, and optional `note`; persisted transactions also carry `id` and integer `withinDayOrder`. Account and instrument shapes follow the design's five-table model exactly.

Errors use `{ code, errors: [{ row?, field?, message, conflictingTransactionId? }] }`; `row` is a one-based draft row number. Preview returns normalized rows, errors, and potential duplicates `{ key, rows, existingIds }`. A batch request is `{ kind, rows, acknowledgedDuplicateKeys }`; acknowledgements identify the exact duplicate relationships reviewed, so a newly introduced duplicate requires another review.

## Task 1: Runnable local app with durable, versioned storage

**Files:** Create root configuration/README, `scripts/dev.mjs`, `server/{index,app,db}.ts`, `server/migrations/001-initial.sql`, `client/{main,App}.tsx`, `tests/persistence.test.ts`; update `docs/dependencies.md` only with actually verified versions/results.

**Interfaces:** `openDatabase(path: string): Database.Database` opens and migrates storage; `buildApp({ db, uiDirectory? }): FastifyInstance` accepts an injected connection without listening. `server/index.ts` owns listen/close and accepts `FINANCIAL_LIFE_DB` for isolated tests; default database is `data/financial-life.sqlite`, outside build output and ignored by Git.

- [ ] **1. Check and install dependencies.** Initialize Git if still absent. Check installed Node/npm, npm stable tags, available stable versions, engines and peers against `docs/dependencies.md`; choose the newest mutually compatible stable set, never prereleases. Install only the baseline packages, commit one lockfile, and verify the native SQLite module loads. Do not treat metadata as build proof.
- [ ] **2. Write persistence tests and run them failing.** Test `reopen_preserves_all_five_record_types`, `constraints_reject_orphans_and_date_collisions`, and `migration_is_repeatable_and_failure_rolls_back`. Assert reopened decimal text such as `'5.7000'` is unchanged; account names/nonnull ISINs are unique, multiple null ISINs work, and price/cash composite dates are unique. Assert a failed migration leaves both schema version and existing records unchanged.
- [ ] **3. Implement the minimal app and migrations.** Use TEXT for ISO dates/financial decimals, foreign keys with restricted metadata deletion, unique `(account_id, instrument_id, date, within_day_order)`, and a migration version outside the five domain tables. Apply each pending migration transactionally. Enable foreign keys per connection; never recreate the database on startup. Add `npm run dev`, `typecheck`, `build`, `start`, `test`, and `test:e2e`; Node runs erasable backend TypeScript, Vite builds `dist/client`, and Fastify serves it in production. Use a small Node launcher for concurrent Vite/server development rather than adding a process-manager dependency.
- [ ] **4. Verify and commit.** Run `npm test -- tests/persistence.test.ts`, `npm run typecheck`, and `npm run build`; all must pass. Start the built app and verify loopback serving, `/api/health`, write/reopen persistence, and missing asset/API paths behaving correctly. Document commands, database location, and shutdown. Commit `feat: add local app and durable SQLite storage`.

## Task 2: Exact input handling and weighted-average replay

**Files:** Create `shared/{contracts,input}.ts`, `server/finance.ts`, `tests/fixtures/history.ts`, `tests/{finance,input}.test.ts`.

**Interfaces:** `parseDate(text: string, allowISO: boolean): ISODate`; `parseDecimal(text: string): DecimalString` throw field-friendly validation errors. `replayHolding(transactions: Transaction[], quotation: Quotation, asOf: ISODate): { quantity: DecimalString; remainingCost: DecimalString; averageCost: DecimalString | null }` sorts by date/order/ID and throws an overselling error naming the offending transaction. `purchaseCost(transaction, quotation): DecimalString` uses authoritative actual totals when present. Export the configured Decimal constructor for server report arithmetic.

- [ ] **1. Write financial/input tests and run them failing.** Use the design's connected fixture and these exact assertions:

  ```ts
  assert.equal(firstPurchaseCost, '57');
  assert.deepEqual(afterSecondBuy, { quantity: '20', remainingCost: '130', averageCost: '6.5' });
  assert.equal(afterSell.quantity, '15');
  assert.equal(afterSell.remainingCost, '97.5');
  assert.equal(percentagePurchaseCost, '9860'); // 10000 nominal at 98.5, fee 10
  assert.equal(overriddenPurchaseCost, '9900'); // includes fee; never 9910
  assert.equal(fractionalPurchaseCost, '1.01'); // 0.125 units at 8, fee 0.01
  assert.equal(parseDate('29/02/2024', false), '2024-02-29');
  assert.equal(parseDecimal('12,3400'), '12.3400');
  ```

  Add named cases for full redemption then rebuy, independent account costs, override on disposals not affecting remaining cost, and 40-digit repeating allocations without cent rounding. Buy 3 for total 1, sell 1, then close the other 2: intermediate remaining cost retains fractional precision and final cost equals `'0'`. Same-day buy 10 at 5, sell 5, buy 10 at 7 leaves cost `'95'`; buy/buy/sell leaves `'90'`, with zero fees. Assert invalid leap days, timezone-sensitive dates, mixed separators, thousands grouping, exponents and nonfinite numbers are rejected; dot/comma fractions and ISO paste dates are accepted. Quantity must be positive; quotes/fees/actual totals are nonnegative, while cash permits signed balances.
- [ ] **2. Implement normalization and replay.** Use calendar validation without timezone conversion. Keep entered fractional precision in stored normalized decimals. Configure decimal.js to 40 significant digits, half-up; never round allocations to cents or use native number arithmetic for finance. Purchases add cost including fees, partial disposals remove average cost regardless of proceeds, and full disposals explicitly reset cost/quantity. A future transaction cannot affect an earlier `asOf` result.
- [ ] **3. Verify and commit.** Run `npm test -- tests/input.test.ts tests/finance.test.ts` and `npm run typecheck`; require all assertions above to pass. Commit `feat: add exact financial replay and input normalization`.

## Task 3: Validated CRUD, ordering, and atomic batches

**Files:** Create `server/{records,routes}.ts`, `tests/api.test.ts`; extend `shared/contracts.ts`, `server/app.ts`, and the history fixture.

**Interfaces:** `validateBatch(db, request: BatchRequest): BatchPreview` is read-only; `saveBatch(db, request: BatchRequest): SavedBatch` revalidates inside a SQLite transaction. Register `GET/POST /api/accounts` and `/api/instruments`, `PATCH/DELETE /api/accounts/:id` and `/api/instruments/:id`; `GET/POST /api/transactions`, `PATCH/DELETE /api/transactions/:id`; `GET/POST /api/prices` and `/api/cash` with PATCH/DELETE keys `/:instrumentId/:date` and `/:accountId/:date` respectively. Add `POST /api/batches/preview`, `POST /api/batches`, and `PUT /api/transactions/order` accepting `{ accountId, instrumentId, date, transactionIds }` containing every transaction for that day/holding in desired order. GET record lists accept date/account/instrument filters where applicable.

- [ ] **1. Write Fastify.inject tests against temporary SQLite and run them failing.** Test CRUD for all five record types, JSON decimal strings, invalid dates/values, explicit non-EUR rejection, unknown IDs, metadata reference protection, and quotation changes rejected while dependent transactions/prices exist. Test hostile Host/Origin, non-JSON mutation bodies, unknown properties and malformed requests. Assertions include:

  ```ts
  assert.equal(invalidBatch.statusCode, 422);
  assert.deepEqual(recordsAfterInvalidBatch, recordsBeforeInvalidBatch);
  assert.equal(rejectedCorrection.json().errors[0].conflictingTransactionId, laterSaleId);
  assert.deepEqual(recordsAfterRejectedCorrection, recordsBeforeCorrection);
  ```

  Cover moving/deleting/reducing a purchase that supports a later sale, moving between holdings, and invalid same-day reorder, including rollback of all order values. A valid reorder changes cost as in Task 2. Duplicate transaction warnings compare date, resolved account/instrument, action and numerical financial fields (ignoring note/order); equivalent `'5'` and `'5.0'` match. Test duplicates within a batch and in storage, explicit retention acknowledgement, and newly introduced duplicates after preview. Price/cash date collisions require explicit PATCH; batch POST never overwrites them. Change history or insert a colliding observation after preview and assert save fails atomically with current row errors.
- [ ] **2. Implement prepared writes and shared validation.** Route single rows through the same history checks as batches. Append within-day order in submission order; moving a transaction to a different date/holding appends it there, and the explicit reorder endpoint controls subsequent correction. Validate complete affected histories on both sides of an edit before committing. Reject overselling with the conflicting record ID, date, and draft row where applicable. Revalidate inside the write transaction; rollback all changes on any error. Use synchronous schema checks for payload shape and perform DB checks in handlers. Return 201 on creation, 200/204 on successful reads/updates/deletes, 400 on malformed input, 404 on absent records, 409 on review/collision/reference conflicts, and 422 on invalid financial history; preserve the shared error shape.
- [ ] **3. Enforce local request boundaries.** Bind only to loopback. Validate configured loopback Host and same-origin Origin for mutations; accept JSON writes and reject cross-origin writes without permissive CORS. Allow requests without Origin for local API checks only when Host is valid. Vite proxies `/api` with the backend Host so development uses the same policy. Test both development and production origin configurations.
  Configure schema validation to reject unknown properties and numeric financial payloads rather than silently stripping/coercing them. JSON numbers must not enter decimal calculations after already losing precision.
- [ ] **4. Verify and commit.** Run `npm test -- tests/api.test.ts tests/finance.test.ts tests/persistence.test.ts` and `npm run typecheck`; all must pass with unchanged database assertions after failures. Commit `feat: add atomic record API and historical correction validation`.

## Task 4: Dated holdings, completeness, and wealth comparisons

**Files:** Create `server/reports.ts`, `tests/reports.test.ts`; extend contracts, routes and fixture.

**Interfaces:** `ReportFilter = { accountIds?: string[]; assetTypes?: AssetType[]; includeCash: boolean }`. `holdingsAt(db, date: ISODate, filter: ReportFilter): HoldingsReport`, `wealthSeries(db, from: ISODate, to: ISODate, filter: ReportFilter): WealthPoint[]`, and `comparePeriod(db, from: ISODate, to: ISODate, filter: ReportFilter): PeriodComparison`. API: `GET /api/reports/holdings?date=…`, `/wealth?from=…&to=…`, `/comparison?from=…&to=…`, with repeated account/asset-type filters and `includeCash`. Report decimal fields remain strings. Each valuation exposes `complete`, nullable `total`, `knownSubtotal`, missing-component reasons and source observation dates; period changes are nullable with reasons. A holding exposes quantity, cost, average cost, nullable value/P&L, and price date.

- [ ] **1. Write report tests and run them failing.** Extend the design fixture to assert at quote 8:

  ```ts
  assert.equal(holding.value, '120');
  assert.equal(holding.unrealizedProfitLoss, '22.5');
  assert.equal(nominalHolding.value, '9850'); // 10000 nominal at 98.5
  assert.equal(incomplete.total, null);
  assert.equal(incomplete.complete, false);
  assert.equal(zeroStartComparison.percentageChange, null);
  ```

  Test no future prices/snapshots, latest eligible observations carried with original dates, zero holdings without prices, zero cash distinct from missing cash, and negative recorded cash included arithmetically. No purchase implicitly creates a price, and no disposal changes cash. Test inclusive/open-ended account tracking dates, same instrument in two accounts, percentage quotations, filters that preserve cash as a separate category, incomplete endpoints disabling full comparisons, and historical corrections updating later results. For complete endpoints 100 and 125, assert absolute change `'25'` and percentage `'25'`. Test invalid/reversed date ranges and no included components yielding complete zero rather than invented missing accounts.
- [ ] **2. Implement report composition.** Reuse Task 2 replay; do not duplicate cost formulas in SQL/UI. Generate daily end-of-day step values for the requested range, with no interpolation. Exclude accounts outside tracking boundaries, and use eligible carried observations for included accounts. Unknown included components produce `total: null` while retaining a separate known subtotal. Preserve observation dates even when old; show their age rather than inventing an agreed freshness threshold. Reports calculate wealth change, including savings, and exclude sale fees/taxes from unrealized P&L.
- [ ] **3. Verify and commit.** Run `npm test -- tests/reports.test.ts tests/api.test.ts` and `npm run typecheck`; all must pass. Commit `feat: add dated holdings and complete wealth reports`.

## Task 5: Keyboard entry, corrections, and report screens

**Files:** Create client API/styles, metadata/entry/picker/report components, Playwright configuration and `tests/browser/{entry,reports}.spec.ts`; extend app shell and package scripts.

**Interfaces:** `request<T>(path: string, init?: RequestInit): Promise<T>` preserves structured API errors. `Picker({ options, valueId, onChange })` always stores IDs and searches names/ISINs. `Entry({ kind, onSaved })` owns drafts; `Reports({ revision })` refetches all active reports when the mutation revision changes. `Metadata({ onSaved })` supplies keyboard-accessible account/instrument CRUD. No client calculation of purchase cost, holdings, or report totals.

- [ ] **1. Write focused browser checks and run them failing.** Use isolated temporary databases and deterministic fixtures. With only keyboard input, create metadata, enter two consecutive transactions, retain account/instrument ID/action/date, and find focus on the next row's editable date. Tab/Shift+Tab follows field order; Enter in an open picker selects first without saving. Disambiguate identical instrument names, switch ID through search, close a picker with Escape, cancel an unsaved edit, and return to a new row with a visible shortcut. Validation retains all values and focuses the first error; simulated server failure preserves the row; delayed response plus repeated Enter produces exactly one transaction. Exercise edit/delete confirmation, dependent-conflict messages, and keyboard same-day reordering.
- [ ] **2. Implement entry and metadata views.** Use ordinary semantic controls with visible focus and accessible error links. Support transactions, prices and cash with shared normalization, exact DD/MM/YYYY display, editable records and confirmed deletion. Show quotation units and the Total paid/Total received override label; make override use visible without applying fees twice. Preserve drafts until confirmed save success, then retain the approved defaults. Disable duplicate submission while a request is pending; refetch lists/reports after every successful mutation.
- [ ] **3. Implement report screens and browser assertions.** Render dated holdings including average cost, P&L, source dates and explicit completeness; date-range/account/asset-type/cash filters; a Recharts step chart with gaps (`connectNulls={false}`) and an equivalent supporting table. Convert decimal strings to numbers only when preparing chart coordinates. Display EUR to two decimals and relevant quantity/quote precision. Tooltips/table show observation dates and missing data. Test the 120/22.50 fixture, incomplete chart gaps, zero-start unavailable percentage, and historical edits refreshing results. Label comparisons as wealth change including new savings; do not present known subtotals as full totals.
- [ ] **4. Verify and commit.** Run `npm run test:e2e -- tests/browser/entry.spec.ts tests/browser/reports.spec.ts`, `npm run typecheck`, and `npm run build`; all must pass. Commit `feat: add keyboard entry and financial report screens`.

## Task 6: Spreadsheet paste with explicit review and atomic save

**Files:** Create `shared/paste.ts`, `client/Paste.tsx`, `tests/paste.test.ts`, `tests/browser/paste.spec.ts`; connect entry views to Task 3 batch endpoints.

**Interfaces:** `parsePaste(kind: EntryKind, text: string): RawPasteRow[]` preserves original cell text and one-based row numbers. `resolvePaste(rows, { accounts, instruments, selectedAccountId?, selectedInstrumentId? }): { rows: ResolvedDraftRow[]; errors: RowError[] }` inherits blank context from the preceding resolved row or current selection, and exposes ambiguous/unknown cells for explicit selection. `Paste({ kind, context, onSaved })` retains raw and normalized drafts and sends resolved IDs to preview/save. Server preview remains authoritative for duplicates/history/collisions.

- [ ] **1. Write parser/API/browser tests and run them failing.** Assert the exact fixed columns: transactions `Date, Account, Instrument, Action, Quantity/nominal, Quote, Fee, Actual total, Note`; prices `Date, Instrument, Quote`; cash `Date, Account, Balance`. Test blank trailing optional transaction cells, LF/CRLF clipboard text, a trailing newline, ISO and DD/MM/YYYY dates, comma/dot decimals, and clear row errors for wrong column counts or malformed values. Fees left blank normalize to zero; actual total/note remain absent. Blank account/instrument cells inherit resolved context visibly; filled cells resolve by ID, ISIN or unique name, never silently create metadata. An unresolved intervening row must not supply an invented context to later rows.
- [ ] **2. Implement the editable preview and review controls.** Show original/resolved entities, normalized dates/decimals, row-specific errors, within-day sequence and duplicate warnings before saving. Offer keyboard-accessible mapping/correction and explicit duplicate retention acknowledgement. Editing a duplicate's relevant fields invalidates its old acknowledgement. Price/cash collisions direct users to explicit edit. Disable saving invalid/unreviewed batches. On any server/network error preserve every cell, mapping and useful focus; refresh preview errors without discarding the draft.
- [ ] **3. Prove atomic keyboard saving.** In Playwright paste three transactions with one invalid row; assert zero stored rows, correct that row using the keyboard, review duplicates, then save once. Assert three records in original sequence and correct holdings. Exercise both price and cash paste, unknown/ambiguous entities, legitimate duplicate retention, and a server-side collision/oversell introduced after preview; failure must preserve the full draft and save none. Repeated Enter while saving must not create a second batch.
- [ ] **4. Verify and commit.** Run `npm test -- tests/paste.test.ts tests/api.test.ts`, `npm run test:e2e -- tests/browser/paste.spec.ts`, and `npm run typecheck`; all must pass. Commit `feat: add reviewed atomic spreadsheet paste`.

## Task 7: Integrated acceptance and operating instructions

**Files:** Finalize `README.md`, `docs/dependencies.md`, and the existing checks only where acceptance exposes a real gap.

**Interfaces:** Existing scripts and API contracts; no additional product subsystem.

- [ ] **1. Run complete checks.** From the locked installation run `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e`. Require clean exits and inspect failed assertions rather than weakening them. Verify the resolved dependency tree has no prereleases or incompatible required peers, and native SQLite opens/writes/reopens under the selected runtime.
- [ ] **2. Exercise the production path.** Run `npm start` against a temporary file database and built assets; enter the connected financial fixture, a price and independent cash snapshot. Check dated totals, quit server/browser, restart on the same file, and verify all five record types, order and report values survive. Confirm an invalid historical edit leaves both records and reports unchanged; confirm a valid price/cash correction updates affected history. Check loopback binding and local write protection on this production path too.
- [ ] **3. Finish the concise runbook and commit.** Document runtime/version evidence, development/build/start commands, data directory, manual input/paste formats, keyboard shortcuts, missing/stale-data behavior and wealth-change wording. Record actual verification outcomes and any remaining limitations. Commit `docs: record verified tracker workflows and local operation` only after the checks pass.

## Review and execution boundary

This is one dependent application plan, with seven independently verifiable increments. The current deliverable is this document only; no package installation or product implementation is authorized by this planning step. Review the plan before execution. Native inline implementation is recommended to keep the shared financial/API interfaces in one context; subagent-driven execution is available if preferred. Initialize an isolated workspace at execution time when applicable; this documentation-only directory currently has no Git repository.
