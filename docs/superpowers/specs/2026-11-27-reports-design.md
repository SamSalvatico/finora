# Reports page design

Status: Implemented on `codex/reports-charts` after the user instructed implementation. Design decisions were agreed through Q1–Q11. See the [implementation plan](../plans/2026-11-27-reports-charts.md) for verification results.

## Confirmed purpose

Reports primarily explain what happened to tracked financial assets during a selected period: what changed and what the recorded data can explain.

Planning and forecasts are a separate need.

## Confirmed scope and disclosure behavior

- Use only the existing investment transactions, price observations, and cash balance snapshots. Do not add a cash-flow ledger in this version.
- Keep the overview and missing-data warnings visible.
- Put detailed reports in independent collapsible sections. Several sections can remain open for comparison.
- Open the main trend by default. Close secondary details by default.
- Each closed section shows its name, date or range, and a compact result or completeness status.
- Keep the user's open sections unchanged when filters update.

## Interface direction

Use the existing Calm Ledger design system. This is an Operate surface: users must scan financial results and inspect their recorded sources.

Place shared filters and the visible overview before the four report sections. Keep valuation warnings outside the collapsible content.
Use the existing native disclosure pattern, visible keyboard focus, and labelled controls. Preserve exact values in accessible tables alongside charts.
Charts must not rely on color alone to distinguish amounts or missing data.

## Confirmed report sections

| Section | Content |
| --- | --- |
| Asset history | Step lines for total financial assets, investments, and cash; start/end wealth change. |
| Allocation and concentration | Horizontal bars grouped by exposure, asset type, account, or instrument. Combine the same instrument across accounts. |
| Unrealized profit/loss | Positive/negative bars by instrument, exact values, and remaining purchase cost. |
| Holdings and source observations | Detailed tables with quantities, prices, cash snapshots, and observation dates. |

## Confirmed reporting range

Open Reports on the last 12 months. Provide This month, This year, and All recorded history shortcuts. Retain custom From/To dates.

## Confirmed filters and date semantics

- All sections share the date, account, asset-type, and Include cash filters.
- Asset history and wealth change use the selected From/To range.
- Allocation, holdings, and unrealized profit/loss use the To date.

## Confirmed allocation percentage rules

- Default to Exposure. Provide asset-type, account, and instrument views.
- When Include cash is selected, keep Cash as a separate category in exposure, asset-type, and instrument views. Omit it when cash is excluded.
- In the account view, combine each account's investments and included cash.
- Keep Mixed and Unspecified exposure categories visible. Do not invent an underlying exposure breakdown.
- Show percentages only when all selected values are known, no selected balances are negative, and the selected total is positive.
- Use the selected total as the percentage denominator. Do not silently replace it with a known subtotal.
- Otherwise show signed EUR bars for known values and identify missing values. Do not replace unknown values with zero.
- For example, EUR 10,000 invested and EUR -1,000 cash appear as signed amounts without allocation percentages.

## Confirmed unrealized profit/loss scope

- Include all holdings open at the To date, including purchases before the From date.
- Aggregate each instrument across selected accounts after calculating each holding's remaining purchase cost.
- Exclude fully sold holdings from this chart. Retain them in the detailed records.
- Label the measure as accumulated unrealized profit/loss at the To date, before sale fees and taxes. Exclude dividends and coupons.
- Do not describe it as a gain earned within the selected period or as total investment return.

## Confirmed partial-data behavior

- Determine availability from the observations required by each measure.
- A missing cash snapshot makes the combined valuation unavailable. It does not make fully priced investment profit/loss unavailable.
- A missing investment price makes the affected holding's value and unrealized profit/loss unavailable. Do not present its instrument group or the full profit/loss aggregate as complete.
- Keep fully known individual results visible. Identify any displayed partial amount as a known subtotal or partial result.
- Use a gap for an unavailable chart value. Never replace missing values with zero or join the line across a gap.
- Wealth change needs complete valuations at both endpoints. Retain the existing explanation when either endpoint is incomplete.
- A zero starting value has no percentage wealth change. Explicitly recorded zero values remain known values.
- Show observation dates separately from completeness. Carrying an older observation forward does not make it a current market quote.

## Current platform constraints

- The platform records investment transactions, price observations, and independent cash balance snapshots in EUR.
- It has no spending, income, or external cash-flow ledger. A complete explanation of savings versus investment returns needs additional data.
- Wealth change and unrealized profit/loss are distinct measures. Neither is total investment return.
- Asset type and exposure are distinct classifications.
- Valuation completeness and observation age are distinct facts. Missing values must remain visible.
- Cash balances can be negative. The confirmed allocation percentage rules cover this case.
- Instrument classifications have no effective-date history. Historical reports use the current classifications.
- Account tracking boundaries can change the reported total without an investment gain or loss.

## Acceptance examples

1. An instrument held in two selected accounts appears once in the instrument allocation and profit/loss charts. Detailed holdings retain both account rows.
2. EUR 10,000 invested and EUR -1,000 cash produce signed allocation bars without allocation percentages.
3. A missing cash snapshot leaves the combined total unavailable while fully priced investment profit/loss remains available.
4. A missing instrument price leaves affected values unavailable. Known results remain visible with explicit partial labels where needed.
5. A holding purchased before From and still open at To appears in unrealized profit/loss. A holding fully sold by To does not appear in that chart.
6. Opening Allocation and then changing filters leaves Allocation open. Its summary and contents update together after a successful report update.
7. Closing every report section leaves the overview and missing-data warnings visible.

## Decision record

All product choices raised in Q1–Q11 are settled. No open product-design decisions remain in this scope.
The glossary defines Allocation and Concentration. These reversible report and disclosure choices do not require a new ADR.

## References

- [Domain language](../../../GLOSSARY.md)
- [Existing design system](../../../DESIGN.md)
- [Current reports page](../../../client/Reports.tsx)
