# Navigation and sale tax implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task by task.

**Goal** Make Finora's destinations easier to find and show the current estimated tax on a saved sale.

**Architecture** Store configured rates in the shared SQLite dataset. Reuse the decimal settlement and weighted-average cost calculations for the sale estimate. Add the controls and read-only estimate to the browser interface used by web and macOS.

**Tech stack** TypeScript, Fastify autoload, shared SQLite migrations, React, Node test runner, and Playwright.

**Spec** [Navigation and estimated sale tax](../specs/2026-12-03-navigation-and-sale-tax-design.md)

## Global constraints

- Use `codex/navigation-sale-tax`. Run `tokensave sync` from the checkout immediately after each commit.
- Serve each new API resource from its own autoload folder under `apps/api/src/routes`. Use the existing financial access and sync write rules.
- Put rate controls and estimates in the web and macOS interface. Carry settings through the shared data layer on compatible Android clients.
- Use decimal arithmetic for the estimate. Round the final estimate to EUR cents.

## Review focus

- An older backup restores with unset rates. Its original checksum must pass before any default fields are filled.
- Editing an instrument from Android or CSV preserves its saved override when the request omits the field.
- An entered zero settlement and an explicit 0% override take precedence over their respective fallbacks.
- A save receipt identifies the sale even when the ledger filters hide it or the user selects **Save and add another**.
- When the estimate read fails, the transaction is already saved and the UI retries only the read.

## Baseline verification

The Vite proxy test and Playwright's development server use port 5173. An existing Finora Vite process held this port during baseline verification. Plan full-suite verification for when the port is available, and keep the existing baseline failure visible in the test report until then.

### Task 1: Group the web and macOS menu

**Files** `apps/web/src/App.tsx`, `apps/web/src/Calendar.tsx`, `apps/web/src/Entry.tsx`, `apps/web/src/styles.css`, and the affected browser tests and navigation guides.

- [ ] Update `tests/browser/signal.spec.ts` to assert the exact destination order, omission of Review and Planning, and heading focus after selecting a destination using a narrow viewport. Run `pnpm exec playwright test tests/browser/signal.spec.ts` and confirm the expected failure.
- [ ] Render the three approved groups and rename the Calendar and Prices destinations and headings. Use the existing navigation disclosure and selection styles. Give the active heading programmatic focus after narrow menu navigation, including first entry to lazy-loaded Reports.
- [ ] Give Review and Planning direct addresses at `/?view=review` and `/?view=planning`. Use these addresses in the existing browser tests for saved review and planning behavior. Update destination selectors and guide labels to match the menu.
- [ ] Run the navigation, review, planning, and bond calendar browser tests. Inspect the menu at desktop and narrow browser widths. Commit the task and sync TokenSave.

### Task 2: Store rates and carry them through backup and sync

**Files** `packages/data/migrations/014-sale-tax-rates.sql`, `packages/data/src/migrations.ts`, `packages/data/src/portable/sale-tax.ts`, `packages/data/src/portable/records.ts`, `packages/data/src/portable/backups.ts`, `packages/sync/src/schema.ts`, `packages/domain/src/contracts.ts`, `apps/api/src/route-schemas.ts`, `apps/api/src/routes/sale-tax-rates/index.ts`, and `tests/sale-tax.test.ts`.

**Interfaces** `SaleTaxRates = Partial<Record<AssetType, string>>`. `GET /api/sale-tax-rates` returns that map. `PATCH /api/sale-tax-rates` accepts a sparse map of percentages or `null` and returns the saved map. Instrument create and edit requests accept `saleTaxRateOverride?: string | null`. Instrument reads expose a configured override as a decimal string.

- [ ] Add failing tests for `GET` returning `{}` on a new dataset, setting an ETF rate of `"26"`, retaining an unrelated asset rate across a patch, rejecting `"100.01"`, and accepting an instrument override of `"0"`. Assert that metadata edits that omit the override preserve it and an explicit `null` clears it.
- [ ] Add `sale_tax_default_rates(asset_type, rate)` and `sale_tax_instrument_overrides(instrument_id, rate)`. Use primary keys on the first column and an instrument foreign key with cascading deletion. Generate the shared migrations with `node scripts/generate-migrations.mjs`. Apply the rate validator to default writes, instrument overrides, and imported backup rows. Write instrument metadata and its override in the existing transaction. Omission preserves a saved override.
- [ ] Add the two tables to the backup and sync schemas after their dependencies. Validate the original checksum on older backups with missing rate tables, then normalize those tables to empty for restore and sync. Preserve the existing strict checks on unrelated data. Accept older sync snapshots on compatible clients and test replay and export with both rate settings present.
- [ ] Add tests for an old backup with neither table, a malformed rate in a backup, and a sync round trip that preserves both rates through an instrument metadata edit. Assert that an update affecting another instrument or asset type leaves other rate rows intact.
- [ ] Run `node --test tests/sale-tax.test.ts tests/backups.test.ts tests/sync-protocol.test.ts tests/sync-apply.test.ts tests/imports.test.ts` and `pnpm mobile:typecheck`. Commit the task and sync TokenSave.

### Task 3: Calculate the estimate on demand

**Files** `packages/domain/src/finance.ts`, `packages/data/src/portable/reports.ts`, `packages/data/src/portable/sale-tax.ts`, `apps/api/src/routes/transactions-sale-tax-estimate/index.ts`, and `tests/sale-tax-estimate.test.ts`.

**Interface** `GET /api/transactions/:id/sale-tax-estimate` returns `{ transactionId, netProceeds, proceedsSource, allocatedCost, profitLoss, rate, rateSource, estimatedTax }`. `proceedsSource` is `"settlement"` or `"quote"`. `rateSource` is `"instrument"`, `"asset-type"`, or `null`. `rate` and `estimatedTax` are `null` when the rate is unset. A missing transaction or a transaction other than a sale returns 404.

- [ ] Add failing API tests. Assert €1.30 on €15 received minus €10 cost at 26%, €0.96 when €13.70 was received, and €1.04 on €15 quoted value less €1 fees. Check an explicit zero settlement, zero override, unset rate, a loss, a percentage-quoted partial sale, and a history correction. Change the rate to 30% and assert €1.50 on the original sale.
- [ ] Replay only the account and instrument history through the requested sale in explicit transaction order. Use `advanceHolding` and `settlementTotal`. Share the disposal amount calculation with `realizedProfitLoss` so both projections use the same allocation. Select the current override or asset-type rate and calculate `max(profitLoss, 0) × rate ÷ 100` with `Decimal`. Format the tax to two decimal places using the app's rounding rule.
- [ ] Run `node --test tests/sale-tax-estimate.test.ts tests/realized.test.ts tests/finance.test.ts`. Commit the task and sync TokenSave.

### Task 4: Show rate settings and the sale estimate

**Files** `apps/web/src/Settings.tsx`, `apps/web/src/Metadata.tsx`, `apps/web/src/Entry.tsx`, `apps/web/src/SaleTaxRates.tsx`, `apps/web/src/SaleTaxEstimate.tsx`, `apps/web/src/App.tsx`, `apps/web/src/styles.css`, `tests/browser/sale-tax.spec.ts`, and `docs/records.md`.

- [ ] Add a failing browser workflow. Configure 26% in Settings, save a €15 sale against a €10 allocated purchase cost, and see an estimate of €1.30. Reopen the sale after changing the rate and verify the new estimate. Cover a missing rate, a 0% instrument override, and a failed estimate request after a successful save.
- [ ] Add the **Sale tax rates** section with one labelled decimal input per asset type. Submit only changed values. In the instrument editor, show the optional override and its inherited rate, and save it with the other instrument fields.
- [ ] Use the saved transaction ID returned by the existing POST or PATCH. Show the estimate in a section after the save notice and on reopening a saved sale. Identify the sale in the section if another draft is open. Use the exact estimate labels from the spec and provide a settings action when rates are unset. Treat a failed estimate read as a separate status with its own retry. Cancel stale reads when the sale changes or the workspace is replaced.
- [ ] Run the sale tax browser test and the affected entry, metadata, realized profit/loss, and backup browser tests. Inspect the rate settings and the estimate visually at wide and narrow widths. Update the record guide and verify keyboard access.
- [ ] Run `pnpm test`, `pnpm typecheck`, `pnpm mobile:typecheck`, `pnpm build`, and `pnpm test:e2e`. Commit the task, sync TokenSave, and verify the branch is ready for squash review.
