# Simplify Reports implementation plan

**Goal** — Put the asset trend first and make individual investment records available from a dedicated instrument page.

**Architecture** — Keep the existing Reports state while the instrument page is open. Add a read-only Fastify endpoint that reuses holdings valuation, weighted-average disposal costs, and the same settlement and quotation rules as Reports. Use the existing date preset helper on both pages.

**Tech stack** — React, Recharts, Fastify autoload, SQLite, Node test runner, and Playwright.

**Spec** — [Simplify Reports and add instrument details](../specs/2026-12-03-simplify-reports-design.md).

## 1. Instrument report data

- [x] In `tests/realized.test.ts`, request `/api/reports/instruments/bond` for a selected account and period. Assert the €500 and €420 gains on €5,000 cost, the two percentages, and account scoping. Check a redemption with zero cost and settlement, and the scoped **All history** range.
- [x] Run `node --test tests/realized.test.ts` and confirm the new endpoint assertion fails.
- [x] Add `instrumentReport` to `packages/data/src/portable/reports.ts` and an `InstrumentReport` response type to `packages/domain/src/realized.ts`. Reuse `holdingsAt`, `realizedProfitLoss`, and `settlementTotal`. Register the route through `apps/api/src/routes/reports-instrument/index.ts`.
- [x] Check **Estimated gain after tax** with an instrument rate override, an unset rate, and a redemption. Reuse the sale tax rounding rule. Calculate on the quote after fees so a settlement with withholding does not reduce the estimate twice.
- [x] Re-run the realized and reports API tests. Check that the existing realized endpoint still passes its amount, ordering, and zero-cost cases.

## 2. Reports page and instrument navigation

- [x] Add the calendar boundary assertion in `tests/report-data.test.ts`. Update the Reports browser cases for fixed Exposure, the new shortcut, and **View source data**. Add a browser workflow that opens a sold-out instrument, retains the selected account across shortcuts, and returns to the same report state.
- [x] Run the targeted date and browser tests and confirm the added coverage fails on the missing controls or destination.
- [x] Update `report-data.ts`, `Reports.tsx`, `ReportCharts.tsx`, `InvestmentReturnReport.tsx`, and `RealizedReport.tsx`. Keep incomplete values visible, make the source data and cash-flow audit available on demand, and remove redundant copy and controls.
- [x] Add `InstrumentDetails.tsx` to show period, account, holdings, and the scoped purchase, disposal and payment records. Include a way back to Reports and a direct link to the instrument view. Update `docs/reports.md` for the new controls and calculation details.
- [x] Run type checking, build, Node tests, and affected browser tests. Inspect Reports and instrument details at wide and narrow widths.
- [x] Verify the branch diff before committing, then run `tokensave sync`.

The 41 affected browser tests and the final check for the after-tax column at 390px and 1440px passed. The full Node suite passed 506 tests. The Vite proxy test returned HTTP 403 while port 5173 was in use by another process.
