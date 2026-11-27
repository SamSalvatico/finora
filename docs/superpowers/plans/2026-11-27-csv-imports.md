# CSV Imports Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add five clearly documented CSV imports with reviewed, atomic, repeatable saves for initial migration and recurring additions.

**Architecture:** A dedicated Import screen sends CSV text to a small synchronous server parser. Import preparation resolves identity and decides create/skip/conflict outcomes, reusing existing financial normalization and history validation. SQLite transactions commit the selected rows together with a durable save receipt.

**Tech Stack:** Existing Node >=26.13.0, TypeScript, Fastify, better-sqlite3, decimal.js, React/Vite, node:test, and Playwright. Add only `csv-parse`, using its synchronous API; install the stable npm `latest` version with `--save-exact` and commit the lockfile.

**Spec:** [Approved CSV import specification](../specs/2026-11-27-csv-imports-design.md).

## Global Constraints

- Files may contain at most **300 data rows**. Use a straightforward implementation; performance optimization is not a current priority.
- All financial amounts are EUR. Blank currency means EUR; explicitly non-EUR data is rejected.
- Investment transactions remain `buy`, `sell`, and `redemption`. Cash snapshots remain independent dated balances.
- Dated market prices belong in the separate Prices CSV. Instruments retain `quotation`; cash snapshots retain `date`.
- Required headers must be present, and every required cell must be populated. Optional columns may be omitted or left blank. Columns may appear in any order.
- Dates must be real calendar dates in `YYYY-MM-DD` form. Numbers use dot decimals without thousands separators.
- Transaction references are trimmed, case-sensitive text. Preserve leading zeros. A blank reference is absent.
- Existing entities are never updated by import. Blank optional metadata fields are unspecified and preserve stored values.
- Users correct data errors in the original CSV and upload it again. Preview does not introduce an editable data grid.
- Every potential duplicate requires an explicit skip-or-keep choice before save. Skipping does not attach a reference to an existing transaction.
- Retrying the same save after a timeout must not insert records twice, including transactions without references.
- For every column, explain its exact header, business meaning, required or optional status, allowed format or values, blank behavior, and an example.
- Preserve existing entry, TSV paste, reports, decimal precision, and local Host/Origin protections. Add incremental migrations; never rewrite migration 001 or a user's database.

## Review Focus

1. A save commits but its response is lost: retrying after reopening SQLite returns the original result and creates no extra reference-free transaction (Task 4; browser coverage in Task 5).
2. A historical purchase price changes after preview while the proposed rows still look valid: Save requires review again because the affected holding history changed (Task 4).
3. A reference string matches one entity's ID and another's name, or metadata supplies contradictory ID/ISIN values: block ambiguity rather than selecting the first match (Task 3).
4. A quoted multiline note changes under an existing transaction reference: it conflicts; note changes alone do not distinguish a reference-free financial match (Tasks 2 and 3).
5. A user changes file/type while an earlier preview is pending: the earlier result cannot replace the current draft or enable Save (Task 5).

## Workspace and preflight

Use the existing worktree `/Users/samuelesalvatico/.paseo/worktrees/2x9zgocz/csv-imports`, branch `feat/csv-imports`, based on documentation commit `1a8d58d`. Do not create another worktree. Source matches local main; no product code has been changed. Node 26.13.0 and npm 11.20.0 are available; this worktree does not yet have `node_modules`.

- [x] Run `npm ci` in this worktree when execution begins.
- [x] Run `npm test`, `npm run typecheck`, and `npm run build` separately and record the baseline before edits. These checks have not been run for this plan.

## File responsibilities and shared interfaces

| File | Responsibility |
| --- | --- |
| `shared/contracts.ts`, `shared/input.ts` | Optional `transactionRef` in existing record and editor contracts. |
| `shared/imports.ts` (new) | Five import definitions, per-column help, template headers, and import API types. No Node-only imports. |
| `server/csv.ts` (new) | Strict CSV structure and cell-format checks, 300-row limit, source-row errors. |
| `server/imports.ts` (new) | Read-only preparation, identity/disposition rules, reviewed commit, and retry receipts. |
| `server/records.ts` | Existing record normalization, transaction-reference write constraints, batch writes, and holding replay. |
| `server/migrations/002-transaction-references.sql` (new) | Nullable reference and account-scoped unique index. |
| `server/migrations/003-import-receipts.sql` (new) | Committed import identity, payload fingerprint, and result. |
| `client/Import.tsx` (new) | Column guide, download, upload, preview, duplicate decisions, save and retry state. |
| Existing routes, app navigation, entry editor, metadata views, CSS | Wire the feature into current UI/API patterns. |

Define these names in Task 2 so later tasks use one contract:

```ts
type ImportKind = EntryKind | "accounts" | "instruments";
type ImportSource = { kind: ImportKind; csv: string };
type ImportChoices = Record<string, "keep" | "skip">; // server-issued duplicate keys
type ImportReviewRequest = ImportSource & { choices?: ImportChoices };
type ImportCommitRequest = ImportReviewRequest & { reviewToken: string; importId: string };
type ImportResult = { importId: string; created: number; skipped: number };
type ImportPreviewRow = {
  row: number; // one-based data-record ordinal, excluding header and blank records
  values: Record<string, string | null>; // CSV headers, normalized display values
  disposition: "create" | "skip" | "duplicate" | "error";
  duplicateKey?: string; // retained when an explicit choice resolves this row
  resolved?: { account?: { id: string; name: string }; instrument?: { id: string; name: string } };
};
type ImportPreview = {
  kind: ImportKind; rows: ImportPreviewRow[]; errors: RowError[];
  reviewToken: string; created: number; skipped: number; canSave: boolean;
};
```

`ImportKind`, `ImportSource`, `ImportChoices`, `ImportReviewRequest`, `ImportCommitRequest`, `ImportResult`, `ImportPreviewRow`, and `ImportPreview` are exported from `shared/imports.ts`; `EntryKind` and `RowError` come from `shared/contracts.ts`.

---

### Task 1: Persist and edit optional transaction references

**Files:** Create `server/migrations/002-transaction-references.sql`. Modify `server/db.ts:6`, `shared/contracts.ts:22`, `shared/input.ts:39`, `server/records.ts:51,141,193,350`, `server/routes.ts:42`, `client/Entry.tsx:25,84,100,475`, `tests/api.test.ts`, `tests/persistence.test.ts`, `tests/input.test.ts`, and `tests/browser/entry.spec.ts`.

**Interfaces:** Consumes existing `openDatabase`, `validateBatch`, `saveBatch`, `mutateRecord`, `draftToRow`, and `Entry`. Produces `TransactionInput.transactionRef?: string | null`, normalized to `null` when absent, plus an optional editable form field. SQL column is `transaction_ref`.

- [x] **Step 1: Write failing reference and migration tests.** Reuse the private API `setup()` helper:

```ts
test("transaction references are optional and survive ordinary edits", async () => {
  const s = await setup();
  try {
    const posted = await s.call("POST", "/api/transactions", s.row({ transactionRef: " 000123 " }));
    assert.equal(posted.statusCode, 201);
    const saved = posted.json();
    assert.equal(saved.transactionRef, "000123");
    const edited = await s.call("PATCH", "/api/transactions/" + saved.id, { note: "corrected" });
    assert.equal(edited.json().transactionRef, "000123");
    assert.equal((await s.call("POST", "/api/transactions", s.row({ transactionRef: "000123" }))).statusCode, 409);
  } finally { await s.close(); }
});
```

Also assert: blank/omitted references become null; `000123`, `123`, and differently cased references remain distinct; the same reference works in two accounts; changing account or reference into an occupied pair returns 409; a batch cannot insert an occupied pair twice even when financial duplicates are acknowledged. A version-1 database upgrades without changing transaction IDs, decimal strings, or within-day orders and gains null references. Fix the existing failed-migration test to use `Number(version) + 1` rather than hard-coded version 2, so it still exercises rollback after each new migration. Add input/editor checks that editing preserves the reference and a new row clears it.

- [x] **Step 2: Run the new tests and confirm failure.** Run `node --test tests/api.test.ts tests/persistence.test.ts tests/input.test.ts` and `npx playwright test tests/browser/entry.spec.ts`; expect unsupported reference/schema/field assertions to fail before implementation.
- [x] **Step 3: Implement the reference path.** Register migration 002; add nullable `transaction_ref`, a unique `(account_id, transaction_ref)` index for non-null values, and `CHECK(transaction_ref IS NULL OR length(transaction_ref) > 0)`. Add the column mapping, API schema allowing string/null (max 1000 characters), and trim-to-null normalization. Enforce uniqueness in write validation (`validateBatch` and `mutateRecord`), with the database index as the final constraint; pure row normalization must remain usable for import identity comparison before deciding skip/conflict. Preserve references on patches that omit them. Add `transactionRef` to `draftToRow`, form fields/labels, and the saved transaction display, placing it before Note in the form and clearing it for the next new row.
- [x] **Step 4: Verify.** Repeat the Node and browser commands above, then `npm run typecheck`; expect all targeted tests and existing cases in those files to pass.
- [x] **Step 5: Commit.** Stage only the Task 1 files and commit `feat: persist and edit optional transaction references`.

### Task 2: Define the five formats and parse strict CSV

**Files:** Create `shared/imports.ts`, `server/csv.ts`, and `tests/csv.test.ts`. Modify `package.json`, `package-lock.json`, and `docs/dependencies.md`.

**Interfaces:** Consumes `DomainError`, `RowError`, `parseDate`, and `parseDecimal`. Produces the import types above; `MAX_IMPORT_ROWS = 300`; `importFormats: Record<ImportKind, ImportFormat>`; `csvTemplate(kind: ImportKind): string`; `parseImportCsv(source: ImportSource): ParsedImport`. Define `ParsedImportRow = { row: number; values: Record<string, string> }` and `ParsedImport = { rows: ParsedImportRow[]; errors: RowError[] }` in `server/csv.ts`.

`ImportColumn` in `shared/imports.ts` has string fields `header`, `description`, `format`, `blank`, and `example`; `required: boolean`; machine `type: "text" | "date" | "decimal" | "enum" | "currency"`; optional `values: readonly string[]`; and optional `maxLength: number`. Export `ImportFormat = { label: string; columns: readonly ImportColumn[]; help: readonly string[] }`. Populate all five definitions directly from the approved spec, including exact enums, default/blank semantics, currency handling, and all per-column examples. Templates contain those headers and a final CRLF, without example data rows.

- [x] **Step 1: Write failing parser/contract tests.** Include these direct assertions plus table-driven syntax cases:

```ts
const p = parseImportCsv({ kind: "cash", csv: "\uFEFFbalance,account,date\r\n1.00,Broker,2024-01-01\r\n" });
assert.deepEqual(p.errors, []);
assert.equal(p.rows[0].values.balance, "1.00");
assert.equal(p.rows[0].row, 1);
assert.equal(csvTemplate("instruments"), "name,asset_type,quotation,id,isin\r\n");
assert.equal(importFormats.transactions.columns.find(c => c.header === "transaction_ref")!.required, false);
```

Assert acceptance of 300 nonblank data records and rejection of 301 even when they would all be skipped later. Test header reordering, omitted optional columns, LF/CRLF, BOM, quoted commas, escaped quotes, multiline notes with exact whitespace, and blank records. Reject zero data records, missing/unknown/duplicate headers, bad quoting, wrong field counts, blank required cells (no inheritance), quoted comma decimals, thousands separators, non-ISO/invalid dates, bad enums, non-EUR currencies, and existing text/note/number length limits. Check expected required/optional header lists against the literal spec, not only against another function reading the same definitions.

- [x] **Step 2: Run `node --test tests/csv.test.ts`.** Expect failure because the format/parser modules do not exist.
- [x] **Step 3: Implement the format definitions and parser.** Run `npm view csv-parse@latest version engines --json` and confirm a stable release, then run `npm install --save-exact csv-parse@latest` and record the resolved version in the dependency notes. Use `parse` from `csv-parse/sync` with arrays (`columns: false`), `bom: true`, `cast: false`, `trim: false`, `skip_empty_lines: true`, and `relax_column_count: true`; explicitly validate each array's length yourself. Keep malformed-quote handling strict. Ignore completely blank records before applying the data-record limit; preserve notes, trim ordinary values, uppercase ISIN/currency, and enforce the CSV-specific ISO/dot syntax before calling the existing parsers. Convert expected parser/cell failures to `RowError[]`, retaining source data ordinals and header names. Do not pass permissive manual-entry date/decimal syntax through unchecked.

The selected API and options are documented by the package's [synchronous API](https://csv.js.org/parse/api/sync/) and [options reference](https://csv.js.org/parse/options/). No browser parser or streaming layer is needed.

- [x] **Step 4: Run `node --test tests/csv.test.ts tests/input.test.ts` and `npm run typecheck`.** Expect all cases to pass and existing manual-entry formats to remain supported.
- [x] **Step 5: Commit.** Stage only the Task 2 files and commit `feat: define and parse the five CSV import formats`.

### Task 3: Prepare read-only previews and explicit duplicate decisions

**Files:** Create `server/imports.ts`, `tests/imports.test.ts`, and `tests/fixtures/imports.ts`. Modify `server/records.ts:124,180,430` only to expose reusable normalization/signature helpers and update their existing callers.

**Interfaces:** Consumes Task 1 references, Task 2 `parseImportCsv`/import contracts, and existing `listRecords`/`checkHistories`. Export `normalizeEntryRow(db: Database.Database, kind: EntryKind, row: EntryRow): EntryRow` (rename current private `normalize`), `transactionSignature(row: TransactionInput): string` (rename private `signature`), and the existing `normalizeMetadata(db: Database.Database, kind: "accounts" | "instruments", input: object): any` without changing its behavior. Produce `previewImport(db: Database.Database, request: ImportReviewRequest): ImportPreview`. Internally share preparation with Task 4 through `prepareImport(db: Database.Database, request: ImportReviewRequest): { preview: ImportPreview; createRows: Record<string, unknown>[] }`; `createRows` contains only selected normalized creations, with no generated commit IDs.

The test fixture exports `seedImportDatabase(db: Database.Database): { account: Account; instrument: Instrument }`, creating account `Broker` and instrument `ETF` through existing metadata functions. It does not own database lifetime.

- [x] **Step 1: Write failing preview tests.** A minimal read-only case is:

```ts
test("cash preview is read-only and normalizes a new row", t => {
  const db = openDatabase(":memory:"); t.after(() => db.close());
  seedImportDatabase(db);
  const p = previewImport(db, { kind: "cash", csv: "date,account,balance\n2024-01-01,Broker,1.00" });
  assert.equal(p.canSave, true);
  assert.equal(p.created, 1);
  assert.equal(p.rows[0].disposition, "create");
  assert.equal(listRecords(db, "cash").length, 0);
});
```

Add cases for all five types. Assert ID/name/ISIN resolution, case handling, cross-namespace ambiguity, unknown IDs, conflicting ID/ISIN, a new ISIN with an existing name, unambiguous name fallback, pending metadata duplicates, optional blanks preserving populated metadata, and errors without implicit creation. Same-key snapshot/price numeric equality yields skip; different values yield errors. Supplied transaction refs skip identical contents, conflict on changed notes/totals, distinguish different supplied refs, and detect repeated refs within a file. Reference-free financial matching excludes notes; matches against manual rows and inside the file require choices. Use the returned `duplicateKey` to assert both `keep` and `skip` outcomes and reject choices for non-duplicate/invalid rows. Duplicate choices must stay stable while toggled, and refreshed history validation must reflect the selected creations.

Also pin same-day append order, partial/full disposal cost behavior through existing replay, percentage quotes and actual totals, retroactive disposals invalidating later sales, and valid transactions without cash/prices. Repeated preview calls against unchanged data must produce the same token, without consuming UUIDs or writing records.

- [x] **Step 2: Run `node --test tests/imports.test.ts`.** Expect the missing preview service to fail.
- [x] **Step 3: Implement preparation in `server/imports.ts`.** Map CSV headers to existing domain field names; validate scalars before resolving references. Match metadata by the spec's explicit ID/ISIN/name precedence and compare populated values only, merging optional blanks with an existing target for validation. Track pending creations so in-file matches follow the same rules. Record references must resolve uniquely among all allowed namespaces, with no inheritance. Reuse domain normalizers and the financial signature; apply CSV skip/conflict rules before selecting writes.

For remaining transaction candidates, compute stable per-row duplicate keys from normalized financial signatures and matching existing/in-file identities, independent of current choices. Different supplied nonblank refs remain distinct; any financial pair with a missing ref requires review. Never let a choice hide a malformed row or a conflict. Run existing batch/history validation on the selected entry rows to allocate same-day order and replay the full history; map its errors back to original data ordinals. Ordinary TSV duplicate acknowledgements are not the CSV decision protocol. Build preview display values/resolved names from the normalized result. Its review token fingerprints source, choices, dispositions/resolutions/errors, matched entity state, and complete affected holding histories; exclude random future IDs and unrelated import receipts.

- [x] **Step 4: Run `node --test tests/imports.test.ts tests/api.test.ts tests/paste.test.ts` and `npm run typecheck`.** Expect preview cases and existing API/paste behavior to pass.
- [x] **Step 5: Commit.** Stage only the Task 3 files and commit `feat: preview CSV identity conflicts and duplicate decisions`.

### Task 4: Commit imports atomically with durable retry receipts

**Files:** Create `server/migrations/003-import-receipts.sql` and `tests/import-api.test.ts`. Modify `server/db.ts:6`, `server/imports.ts`, `server/routes.ts:94`, and `tests/persistence.test.ts`.

**Interfaces:** Consumes `prepareImport`, `previewImport`, `saveBatch(db, request, false)`, `createMetadata`, and the shared import API types. Produces `commitImport(db: Database.Database, request: ImportCommitRequest): ImportResult`, `POST /api/imports/preview` (200 `ImportPreview`), and `POST /api/imports` (201 `ImportResult`, including replay).

- [x] **Step 1: Write failing commit/API tests.** With the Task 3 fixture and an empty cash collection:

```ts
const source = { kind: "cash" as const, csv: "date,account,balance\n2024-01-01,Broker,1" };
const p = previewImport(db, source);
const request = { ...source, reviewToken: p.reviewToken, importId: randomUUID() };
const first = commitImport(db, request);
assert.deepEqual(commitImport(db, request), first);
assert.equal(listRecords(db, "cash").length, 1);
assert.equal(first.created, 1);
```

Assert: new metadata/records commit; identical fresh imports produce all-skipped success; referenced conflicts and undecided duplicates save nothing; raw content/choices changed under a committed import ID cause `import_identity_conflict`; relevant changes after preview cause `review_required` with no writes. Include a changed historical purchase quote that leaves the imported row valid but changes the token. Use a temporary on-disk database, close/reopen it, and replay the identical saved request for a reference-free transaction: exactly one transaction and one receipt remain. Inject a SQLite trigger that rejects the second insert of an otherwise valid two-row file and assert rollback of the first row and the receipt. API tests cover both JSON routes, all five kinds, unsafe Host/Origin (403), non-JSON requests (415), invalid request shapes/choices, and request-size errors.

- [x] **Step 2: Run `node --test tests/import-api.test.ts tests/persistence.test.ts`.** Expect missing commit/routes/receipt assertions to fail.
- [x] **Step 3: Implement migration 003, commit, and routes.** Add a STRICT `import_receipts` table with `id TEXT PRIMARY KEY`, `fingerprint TEXT NOT NULL`, and `result TEXT NOT NULL` (serialized `ImportResult`). Register it incrementally. Hash the kind, exact CSV contents, and sorted duplicate choices as the receipt fingerprint; exclude `reviewToken` so a committed retry does not depend on current data. In one `.transaction(...).immediate()` operation: return a matching receipt first; reject a mismatched receipt; prepare/revalidate current data; reject a changed review token (`review_required`, 409); reject invalid/unresolved rows (422); write only selected creations; insert the receipt and return its result. Use existing `createMetadata` or `saveBatch(..., false)` under that outer transaction. Do not infer CSV duplicate acceptance from TSV acknowledgement keys. Return original counts on replay even if other records were subsequently edited.

Register strict JSON schemas for the shared request shapes, including only the five known kinds, string CSV content, at most 300 choice keys with `keep|skip` values, and nonempty commit ID/review token. Preserve current body limits and write protections. Preview returns errors as a non-savable `ImportPreview`; commit returns structured failures through `DomainError`. Stale or incompatible duplicate choices require review and cannot select arbitrary rows for omission.

- [x] **Step 4: Run `node --test tests/import-api.test.ts tests/imports.test.ts tests/persistence.test.ts tests/api.test.ts` and `npm run typecheck`.** Expect successful rollback, stale-review, and reopen/retry checks as well as existing API cases.
- [x] **Step 5: Commit.** Stage only the Task 4 files and commit `feat: commit CSV imports with atomic retry receipts`.

### Task 5: Ship the guided Import screen and verify the whole workflow

**Files:** Create `client/Import.tsx` and `tests/browser/import.spec.ts`. Modify `client/App.tsx:12,59,113`, `client/api.ts:3`, `client/Metadata.tsx` (saved metadata lists), `client/styles.css`, `tests/browser/pending.spec.ts`, and `README.md`.

**Interfaces:** Consumes shared `importFormats`, `csvTemplate`, import request/results, existing `write`/`request`, and Task 4 routes. Produce `Import({ onSaved, onPendingChange }: { onSaved: () => void; onPendingChange?: (pending: boolean) => void })`. Add `RequestError.code: string`, retaining `errors`, so the UI can distinguish `review_required` from an uncertain network result.

- [ ] **Step 1: Write failing browser acceptance tests.** Use the existing `seed` helper for record tests and unique names for metadata imports. Begin with the field explanation that prompted clarification:

```ts
await page.goto("/");
await page.getByRole("button", { name: "Import", exact: true }).click();
await page.getByLabel("CSV type", { exact: true }).selectOption("instruments");
const guide = page.getByRole("table", { name: "CSV column guide" });
await expect(guide.getByRole("row").filter({ hasText: "quotation" })).toContainText("per-unit");
await expect(guide.getByRole("row").filter({ hasText: "quotation" })).toContainText("percentage");
await expect(guide.getByRole("cell", { name: "date", exact: true })).toHaveCount(0);
```

For every type, assert all spec columns and required/optional/format/blank/example content are visible before upload, and downloaded headers match the documented format. Cover full initial setup (accounts, instruments, transactions, cash, prices), invalid-file errors and source reupload, explicit duplicate keep/skip with server refresh, all-skipped success, 300/301 row behavior, editable references, discoverable metadata IDs, and incomplete reports before observations arrive. Delay a preview and change file/type; its old result must not become the current preview. Delay Save and assert fields/navigation/double submission are protected. For lost-response retry, use `route.fetch()` to commit once then abort the browser response; retry must submit the same `importId` and payload and leave one reference-free transaction. A `review_required` response must clear Save eligibility and require renewed review while retaining the source.

- [ ] **Step 2: Run `npx playwright test tests/browser/import.spec.ts`.** Expect failure because Import navigation and controls are absent.
- [ ] **Step 3: Implement the Import UI.** Add the Import navigation item and mount its screen persistently under a hidden container, as existing paste/metadata drafts are retained. Exclude the Import view from `EntryKind` rendering. Provide the CSV-type selector, visible shared column guide, native template download, labeled file input, Preview button, normalized preview table, data-row errors, per-duplicate choices, and create/skip counts. Keep the guide available throughout preview; explain dependency order and financial conventions using the spec's examples. Expose account/instrument IDs in metadata views. Use current semantic tables, labels, focus styles, and horizontal table scrolling.

Keep source text, preview, choices, and logical import identity in the component. Changing source/type invalidates review and starts a new import. A request-generation guard prevents old file reads/previews from replacing newer state. Choices trigger fresh server review; Save stays disabled while it is pending or invalid. Freeze the exact commit request when saving, guard repeated clicks with a ref, and use `onPendingChange` to protect navigation. On network/general failure preserve that request for Retry save; do not regenerate its identity or automatically re-preview it. On a confirmed `review_required` failure, retain source and draft choices but invalidate the review token. An explicit fresh preview must revalidate those choices against current server duplicate keys, retain choices for unchanged matches, and require fresh decisions for changed matches; obsolete keys cannot authorize skipping a row. On success refresh application data and show committed counts; do not leave the successful draft ready for another fresh save.

Update README with the five formats, 300-row limit, column-help location, import order, optional-reference consequences, no-overwrite behavior, and retry behavior. Document the actual resolved parser dependency in Task 2's dependency notes without rewriting unrelated dependency history.

- [ ] **Step 4: Run final acceptance.** Run `npm test`, `npm run typecheck`, `npm run build`, and `npm run test:e2e` separately. Install the matching Playwright Chromium with `npx playwright install chromium` if unavailable. Inspect the Import screen at desktop and narrow widths; check column explanations, labels, error focus, long notes, duplicate choices, and template download. Expect all automated checks to pass and tables to remain usable through horizontal scrolling. No benchmarks or extra performance work.
- [ ] **Step 5: Commit.** Stage only the Task 5 files and commit `feat: add guided CSV import workflow`.

## Completion and review

- [ ] Review the complete branch against the approved spec, with particular attention to the five Review Focus cases and preservation of TSV/manual semantics. Apply the execution method selected by the user; for Native execution, obtain the final independent branch review after implementation.
- [ ] Confirm a clean worktree, report the actual checks and their results, and link the implementation and documentation. Keep merging or publishing separate from implementation completion.

Plan self-review: the five tasks cover every spec section, including column explanations, new/existing metadata, all duplicate modes, full holding histories, editable reference persistence, stale review, and durable retry safety. Task interfaces use the same shared names throughout. No product code or dependencies were changed while writing this plan.

Execution recommendation: **Native**. The five tasks share contracts and proceed through one sequential flow; one implementer can carry that context directly, followed by an independent review of the completed branch.
