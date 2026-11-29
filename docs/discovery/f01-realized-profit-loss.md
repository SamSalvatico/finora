# F01 Realized profit and loss discovery

Status: Discovery complete; ready for implementation planning.
Started and approved on 2026-11-29 using `grill-with-docs`.
Feature tracker: [F01](../planned-features.md#f01-realized-profit-and-loss).

## Agreed requirements

The user confirmed Q1–Q3 in the first round, Q4–Q7 in the second round, and Q8–Q11 in the third round.

### Q1 Purpose and cost model

Report the economic profit/loss from sales and redemptions.
Use the existing weighted-average purchase cost separately for each instrument and broker account.
Exclude separate dividend and coupon payments and tax calculations from F01.
Preserve income and tax components already embedded in recorded settlement totals, as agreed in Q10.

### Q2 Reporting period

Include sales and redemptions dated within the selected From and To dates, including both boundary dates.
Use the earlier transaction history to determine attributable purchase cost.
Include fully sold holdings.

A purchase in 2024 followed by a sale in 2026 contributes realized profit/loss to the 2026 report.
The purchase remains part of the cost history even though it is outside that report period.

### Q3 Required detail

Show an overall total and summaries by instrument and broker account.
Provide individual disposal rows so the user can check each calculation.
Each disposal row shows proceeds, allocated purchase cost, fees, and realized profit/loss.

### Q4 Fees and settlement totals

Without an actual settlement total, disposal proceeds equal the quoted transaction value minus the disposal fee.
Use the instrument's quotation convention to calculate the transaction value.
When an actual settlement total is provided, use it directly. Do not subtract the fee again.

Selling 10 units at EUR 120 with a EUR 5 fee gives EUR 1,195 in proceeds.
If the recorded actual settlement total is EUR 1,190, use EUR 1,190 in proceeds instead.

Realized profit/loss equals disposal proceeds minus the allocated purchase cost.
Purchase fees remain included in purchase cost under the existing weighted-average model.

### Q5 Corrections

Edits, deletions, and transaction reordering automatically recalculate all affected realized profit/loss from the corrected history.
An earlier purchase correction can change the purchase cost allocated to a later disposal.

### Q6 Closed accounts

Include an account's in-period disposals even when the account closed before the report's To date.
Use disposal dates and selected account filters for inclusion, rather than the account's status at the period end.

### Q7 Missing observations

Missing or stale market prices and cash snapshots do not block realized profit/loss calculations.
Use the recorded transactions and their purchase cost history.

### Q8 Report placement and filters

Add a dedicated realized profit/loss section to Reports, separate from unrealized profit/loss.
Use the existing From, To, account, and asset-type report filters.
Table searches and filters change visible rows without changing report totals.

### Q9 Percentage results

Show both EUR profit/loss and its percentage of allocated purchase cost.
Calculate the percentage as realized profit/loss divided by allocated purchase cost, multiplied by 100.
For each summary, divide total realized profit/loss by total allocated purchase cost. Do not average disposal percentages.
When allocated purchase cost is zero, show “Not available” for the percentage and retain the EUR result.

This percentage is not annualized and does not represent the investment return planned for F03.

### Q10 Mixed settlement amounts

Preserve recorded settlement totals without automatically separating embedded interest, coupon income, or tax amounts.
The current transaction fields do not identify those components separately.
Disclose this limitation in the report. Do not label the result as guaranteed before-tax profit/loss or as excluding all income effects.

Separate dividend and coupon payments are excluded. Income or tax components embedded in purchase or disposal totals affect the result.
This qualifies the income exclusion in Q1; it does not add income tracking or tax calculations to F01.

### Q11 Zero or negative proceeds

Allow zero actual settlement totals and negative calculated proceeds when disposal fees exceed the quoted transaction value.
Do not limit a loss to the allocated purchase cost.
An explicitly recorded zero actual settlement total overrides the quoted value and fee calculation.

With EUR 100 allocated purchase cost, zero quoted proceeds, and a EUR 5 disposal fee, the realized loss is EUR 105.
If an actual settlement total of zero is provided instead, proceeds are zero and the realized loss is EUR 100.
Existing validation of entered transaction amounts remains unchanged; negative calculated proceeds do not imply support for negative actual settlement inputs.

## Decision tree

| Branch | Resolution |
| --- | --- |
| Scope and cost attribution | Q1–Q3: economic results, weighted-average cost per instrument/account, period disposals, and detailed summaries |
| Proceeds and exceptional amounts | Q4, Q10, Q11: fee-aware calculation, authoritative actual totals, disclosed embedded components, zero and negative calculated proceeds |
| Corrected history | Q5: recalculate affected results after corrections and reordering |
| Historical account inclusion | Q6: closure before the period end does not remove in-period disposals |
| Observation availability | Q7: cash snapshots and market prices do not control report availability |
| Report presentation | Q8–Q9: dedicated Reports section, existing filters, EUR results, and cost-based percentages |

All interview questions are settled. The user confirmed the consolidated requirements and acceptance examples in the final shared-understanding review.

## Acceptance examples

These examples describe expected behavior for implementation and verification. They are not executed software tests.
Use the existing decimal calculation and display conventions. Calculate totals and percentages from unrounded amounts.

| Scenario | Expected result |
| --- | --- |
| Buy 100 units at EUR 10 with EUR 10 purchase fees; sell 40 at EUR 12 with EUR 5 disposal fees | Purchase cost EUR 1,010; allocated cost EUR 404; proceeds EUR 475; profit EUR 71; percentage 17.57%; remaining cost EUR 606 |
| Then sell the remaining 60 units at EUR 11 with EUR 6 disposal fees | Proceeds EUR 654; allocated cost EUR 606; profit EUR 48; remaining cost zero. Across both disposals: profit EUR 119 on EUR 1,010 cost, or 11.78% |
| A sale has EUR 1,000 allocated cost, 10 units at EUR 120, EUR 5 fees, and EUR 1,190 actual settlement total | Proceeds EUR 1,190; profit EUR 190. Do not subtract the EUR 5 fee again |
| Buy EUR 1,000 nominal at a percentage quotation of 98 with EUR 2 fees; redeem it at 100 without fees | Purchase cost EUR 982; proceeds EUR 1,000; profit EUR 18 |
| A disposal has EUR 100 allocated cost, a nonzero quote, a fee, and an actual settlement total of zero | Proceeds zero; loss EUR 100; percentage −100% |
| A disposal has EUR 100 allocated cost, zero quoted value, EUR 5 fees, and no actual settlement total | Proceeds −EUR 5; loss EUR 105; percentage −105% |
| A disposal has zero allocated cost and EUR 10 proceeds | Profit EUR 10; percentage “Not available” |
| The same instrument yields EUR 200 profit on EUR 1,000 cost in account A and EUR 100 loss on EUR 1,500 cost in account B | Keep cost histories separate. Combined profit EUR 100 on EUR 2,500 allocated cost; combined percentage 4% |
| No disposals match the selected report period and filters | Total realized profit/loss is EUR 0; percentage is “Not available”; show an empty-state explanation |

Also verify these agreed behaviors:

- Purchases before From supply cost history; disposals on From and To are included, and later disposals are excluded.
- Fully sold holdings and disposals from accounts closed before To remain visible when they match the report filters.
- Missing or stale prices and cash snapshots do not block the report. The cash inclusion setting does not change realized profit/loss.
- Corrections and valid same-day reordering change affected results. Preserve existing rejection of transactions that oversell a holding.
- Report filters change the calculation scope; table filters only change visible rows.
- Separately recorded income is excluded, while components embedded in recorded settlement totals remain reflected in the result.
- The report calculates from recorded transactions without changing cash snapshots, price observations, or source transactions.

## Current behavior relevant to discovery

- [The existing cost decision](../adr/0002-weighted-average-purchase-cost.md) defines weighted-average cost per instrument and broker account, including purchase fees.
- [Holding calculations](../../server/finance.ts) remove attributable cost on a disposal but do not calculate its proceeds or realized profit/loss.
- A recorded actual settlement total already includes the transaction fee. See [the glossary](../../GLOSSARY.md).
- [Reports](../../server/reports.ts) calculate from current source records. End-date valuations currently exclude accounts outside their tracking dates.
- Edits, deletions, and changes to transaction order are validated against the resulting transaction history in [record handling](../../server/records.ts).
- [Table filters](../adr/0006-keep-table-filters-separate-from-report-calculations.md) change visible rows without changing report calculations.

## Final review

The user confirmed that these requirements and examples match the shared understanding of F01 on 2026-11-29.
Discovery is complete. Use these requirements as input to implementation planning when F01 is selected for implementation.
The user chose to continue discovery of the remaining planned features next.
