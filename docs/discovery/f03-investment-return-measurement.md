# F03 Investment return measurement discovery

Status: Discovery complete; ready for implementation planning.
Started and approved on 2026-11-29 using `grill-with-docs`.
Feature tracker: [F03](../planned-features.md#f03-investment-return-measurement).

## Requested behavior

Measure investment performance separately from changes caused by new savings or withdrawals.
Use annualized money-weighted return for invested holdings, with recorded trades, income payments, and boundary market valuations.

## Agreed requirements

The user confirmed Q1–Q2 in the first round, Q3–Q6 in the second round, Q7–Q10 in the third round, and Q11–Q14 in the fourth round.

### Q1 Return measure

Focus the first version on money-weighted return using XIRR, accounting for the amounts invested and their dates.
Defer time-weighted return to a later version.

### Q2 Measurement scope

Measure invested holdings only, with results overall, per instrument, and per account.
Exclude bank balances and uninvested broker cash from the measurement boundary.
Use investment transactions, recorded income, and market valuations.
The calculation is independent of the F02 cash adjustment checkbox.

Purchases represent money invested into this boundary; sales and redemptions represent money received from it.
Include every matching recorded trade, whether entered manually, pasted, or imported.
Do not infer investment cash flows from changes in bank or broker cash snapshots.

### Q3 Income records

Add basic records for dividend and coupon payments.
Record the payment date, account, instrument, payment type, net EUR amount received, and an optional note.
These records feed return calculations without automatically changing broker cash.
Income workflows and settlement-overlap rules are defined in Q7 and Q8.

### Q4 Period boundaries

Use the selected holdings' market value at the end of the day immediately before From as the opening value.
Include cash flows dated From through To, including both boundary dates.
Use the selected holdings' end-of-day market value on To as the closing value.

For a 2026 report, use opening holdings valued at 31 December 2025, payments and trades during 2026, and closing holdings valued at 31 December 2026.
Use market values at the boundaries. Earlier purchase history reconstructs opening quantities; do not also count those earlier purchases as in-period cash flows.
Date the opening valuation cash flow on the day before From and the closing valuation cash flow on To.

### Q5 Missing and stale prices

Missing required opening or closing prices make the affected return unavailable.
Allow carried-forward older prices with clear source dates and warnings. Never use future prices.
Calculate unaffected instrument results normally, but do not present a partial selection as a complete overall return.
Zero holdings have known zero value without a price observation.

### Q6 Initial transaction support

Use the existing purchase, sale, and redemption history in the first version.
New securities-transfer and opening-position entry types are outside the initial scope.
Require sufficient recorded trade history to reconstruct holdings. Document unsupported transfer histories and do not manufacture purchases or sales to fill gaps.

### Q7 Income workflows

Support manual income entry, CSV import with preview and duplicate review, and later editing or deletion.
Reuse the existing import workflow. Preserve legitimate identical payments when the user explicitly confirms them.

### Q8 Embedded income and double counting

A separate income record contributes to returns only when the payment is not already included in a recorded transaction's settlement total.
Keep settlement totals authoritative. Show an entry reminder to prevent users from recording the same receipt twice.
Do not automatically split or infer embedded income or taxes; the user must avoid recording an already included receipt as another income payment.

A EUR 1,020 redemption settlement that includes a EUR 20 coupon must not receive another EUR 20 income cash flow.
Recorded purchase and disposal totals retain any embedded income or tax effects, consistent with F01 and F02.

### Q9 Unavailable or ambiguous XIRR

Show “Not available” with a reason when there is insufficient dated cash-flow information, no valid solution, or no uniquely established solution.
Retain supporting amounts and cash-flow details when available.
Do not substitute zero or select an arbitrary rate.
Use this policy for insufficient elapsed time, absent required cash-flow signs, and cases where a stable unique solution cannot be established.

### Q10 Report results

Add a dedicated investment return section to Reports with annualized XIRR, period investment gain in EUR, opening and closing values, and cash-flow details.
Show overall, instrument, and account results.
Calculate aggregate XIRR from the combined cash flows, rather than averaging individual rates.
Warn when the measured cash-flow history spans less than one year.

### Q11 Income eligibility

Require an existing account and instrument, and a nonnegative net EUR amount. Allow zero amounts.
Attribute the payment to the investment account that earned it and use the actual receipt date.
Allow payments received after a holding has been sold. Do not require a current holding.

### Q12 Corrections

Changes to income records, trades, or price observations automatically recalculate affected historical returns.
Editing or deleting an income payment updates the report without changing holdings or broker cash.

### Q13 Closed accounts and holdings

Retain fully sold investments and closed accounts when they have an opening value, closing value, or activity within the selected period.
Include relevant late income payments.
An account's status at To must not erase its historical return.

### Q14 History completeness

State that results depend on the trades, income payments, and prices actually recorded.
Missing income or unsupported transfer history can make a calculated result incomplete.
Label a zero income total as “Recorded income: EUR 0”, without claiming no income was earned.
Do not claim a complete economic history merely because the calculation has a numerical solution.

## Calculation contract

Apply the selected account and asset-type report filters to the investment records.
Use the same measurement period for overall, instrument, and account results.
Table searches and filters change visible rows only; preserve the existing report-total behavior.

Construct the cash-flow schedule from the investor's perspective:

| Cash-flow source | Signed amount | Date |
| --- | --- | --- |
| Opening investment market value | Negative opening value | Day immediately before From |
| Purchase | Negative amount paid, including recorded fees | Recorded transaction date within From through To |
| Sale or redemption | Signed net disposal proceeds | Recorded transaction date within From through To |
| Separately paid dividend or coupon | Positive net amount received | Recorded receipt date within From through To |
| Closing investment market value | Positive closing value | To |

For trades, use the actual settlement total when supplied, including zero.
Otherwise, calculate the quoted value using the instrument's quotation convention, add purchase fees, or subtract disposal fees.
Net disposal proceeds can be negative when fees exceed quoted value, consistent with F01 and F02.
Use valuation boundary dates for opening and closing cash flows, retaining quote observation dates separately as sources.

Calculate XIRR using actual calendar-day differences and a 365-day year.
For signed flows C at dates t, solve the following equation for a supported real rate r greater than −1:

`sum(C / (1 + r) ^ ((t - first_cash_flow_date) / 365)) = 0`

Retain source records in the cash-flow audit. Combine same-day amounts for the numerical calculation.
Zero net cash-flow dates must not extend the measured cash-flow span used for short-duration warnings.
Show “Not available” when a stable unique rate cannot be established, including a schedule whose nonzero flows all occur on one date.

Calculate period investment gain as:

`closing market value - opening market value - purchase payments + signed disposal proceeds + separately recorded income`

Use unrounded values in calculations and existing financial display conventions for output.
If XIRR is unavailable but all required amounts are known, retain the EUR period gain and supporting amounts.
If a required boundary valuation is missing, the affected complete period gain is also unavailable; label any known components as partial.

Assess price age at each valuation boundary, preserving the source date and existing stale-observation cutoff.
Use market price observations consistently with the unadjusted EODHD price policy; do not combine an income-adjusted total-return series with separately added income.
The calculation does not create or change transactions, income payments, prices, or cash observations.

## Decision tree

| Branch | Resolution |
| --- | --- |
| Measurement boundary | Q2 and Q13: invested holdings only, overall/instrument/account results, and historical closed-account inclusion |
| Return measure | Q1: XIRR in the first version; time-weighted return deferred |
| Cash-flow records | Q3, Q6, Q7, Q8, and Q11: dividend/coupon records, existing trade types, entry workflows, settlement overlap, and payment eligibility |
| Reporting period | Q4 and Q5: boundary market values, inclusive cash-flow dates, and missing/stale price handling |
| Presentation | Q9, Q10, and Q14: dedicated Reports section, annualization, supporting amounts, audit details, unavailable results, and recorded-history limitations |
| Corrections and exceptional cases | Q9 and Q12: recalculation after corrections and explicit unavailable results when a stable unique rate cannot be established |

All interview questions are settled. The user confirmed the consolidated requirements and acceptance examples in the final shared-understanding review.
The measurement boundary is recorded in [ADR 0008](../adr/0008-measure-return-on-invested-holdings.md).

## Acceptance examples

These examples describe expected behavior for implementation and verification. They are not executed software tests.
Unless specified otherwise, the report covers 1 January through 31 December 2026.
Opening valuation is dated 31 December 2025 and closing valuation is dated 31 December 2026, a 365-day interval.
Income in the examples is separately paid and not already included in a trade settlement.

| Scenario | Expected result |
| --- | --- |
| Opening value EUR 1,000; closing value EUR 1,100; no trades or income | Annualized XIRR 10%; period gain EUR 100 |
| The same values, with EUR 50 income received on To | XIRR 15%; period gain EUR 150 |
| Opening value EUR 1,000; purchase payment EUR 1,000 on To; closing value EUR 2,200 | XIRR 20%; period gain EUR 200. The new purchase is not treated as gain |
| Report From is 31 December 2025; no opening holdings; purchase payment EUR 1,005 on From; closing value EUR 1,100 on 31 December 2026 | Cash flows −EUR 1,005 and +EUR 1,100 over 365 days; XIRR 9.45%; period gain EUR 95 |
| The same report dates, with purchase payment EUR 1,000 on From and full sale on To at actual settlement EUR 1,190 | Closing value zero; XIRR 19%; period gain EUR 190. Do not subtract a separately recorded fee from the actual total again |
| Opening value EUR 1,000; full redemption settlement EUR 1,020 on To already includes a EUR 20 coupon; no additional income record | XIRR 2%; period gain EUR 20. Show the entry reminder against recording the coupon again; do not imply automatic overlap detection |
| Instrument A opens at EUR 1,000 and closes at EUR 1,100; B opens at EUR 9,000 and closes at EUR 10,800 | Overall XIRR 19%; period gain EUR 1,900. Do not average the instrument rates of 10% and 20% |
| No opening holdings; purchase EUR 1,000 on 1 January 2026; closing value EUR 1,100 on 31 December 2026 | Cash-flow span 364 days; annualized XIRR 10.03%; gain EUR 100; show the short-duration warning |
| No opening or closing holdings; buy for EUR 1,000 and sell for EUR 1,100 on the same date | Gain EUR 100; XIRR “Not available” because the nonzero flows have no elapsed day interval |
| Opening value EUR 1,000; closing value zero; no income or disposal proceeds | Gain −EUR 1,000; XIRR “Not available” because there is no supported finite solution. Do not substitute 0% |
| Opening value zero; closing value EUR 10; no purchase payments or other flows | Gain EUR 10; XIRR “Not available” because the schedule lacks an invested negative amount |
| Flows −EUR 100 on 1 January 2023, +EUR 230 on 1 January 2024, and −EUR 132 on 31 December 2024, with zero closing value | Both 10% and 20% satisfy the XIRR equation; show “Not available” with an ambiguity reason |
| No selected holdings, income, or trades | Period gain EUR 0; XIRR “Not available”; show an empty-state explanation |
| A required opening or closing price is missing | Affected complete XIRR and gain are unavailable; retain known details and unaffected instrument results |
| The required closing value uses an older price observation | Calculate using that carried-forward price; preserve its source date and show applicable age warnings |
| The investment was sold before From, and a EUR 20 income payment arrives during the period | Retain its instrument and account row; recorded income and period gain EUR 20; XIRR unavailable if there is no opening invested value or negative flow |
| Delete the EUR 50 income payment from the second example | Recalculate XIRR from 15% to 10% and gain from EUR 150 to EUR 100; holdings and broker cash remain unchanged |

Also verify these agreed behaviors:

- Earlier purchases reconstruct opening quantities without becoming in-period flows. From-date purchases and To-date payments are included once.
- Fully sold positions need no closing price; zero quantity is a known zero value.
- Closed account status and cash-tracking settings do not remove relevant investment history from the return selection.
- F02 adjustment choices and missing broker cash snapshots do not change XIRR.
- Income entry requires existing account/instrument references and a nonnegative net EUR amount, but no current holding.
- Income records do not change holdings, cash snapshots, or calculated broker cash automatically.
- CSV preview and duplicate review preserve explicitly confirmed identical income receipts and reuse existing atomic import and retry behavior.
- Same-day numerical netting does not remove the individual source records from the audit details.
- Income, trade, and price corrections recalculate affected reports; report table filtering only changes visible rows.
- Unsupported transfers, missing income, and embedded settlement components remain explicit limitations. Zero recorded income is not proof of no earned income.

## Relationship to other features

- [F01](f01-realized-profit-loss.md) defines realized profit/loss and a cost-based percentage. That percentage is distinct from investment return.
- [F02](f02-broker-cash-adjustment.md) defines optional broker cash estimates. Those adjustments do not identify external contributions or withdrawals.
- F01 and F02 have completed discovery and await implementation planning. Their approved requirements do not imply implemented functionality.

## Current behavior relevant to discovery

- [Transactions](../../shared/contracts.ts) record one date, purchase/sale/redemption, quantity, quote, fee, and optional actual settlement total.
- There are no separate income, transfer, external contribution/withdrawal, or opening-position records in the implemented contracts.
- [Holdings](../../server/finance.ts) start at zero and replay recorded trades; overselling is rejected.
- [Reports](../../server/reports.ts) use the latest recorded price on or before each report date. Price observations carry forward with their source dates.
- Current wealth comparisons use inclusive end-of-day endpoint values. F03 period boundaries must be specified separately to avoid counting a boundary-day trade twice.
- [Imported EODHD prices](../adr/0005-use-unadjusted-close-for-imported-price-observations.md) use unadjusted close.
- No XIRR or other investment-return solver is implemented.

## Final review

The user confirmed that these requirements and examples match the shared understanding of F03 on 2026-11-29.
Discovery is complete. Use these requirements as input to implementation planning when F03 is selected for implementation.
The user chose to continue with F04 discovery, allocation targets and contribution planner.

## Reference concepts

Money-weighted return accounts for the dates and amounts of cash flows.
Which transactions are cash flows depends on the measurement boundary: a security investment and a portfolio containing both securities and cash have different boundaries.
See the [Portfolio Performance money-weighted return documentation](https://help.portfolio-performance.info/en/concepts/performance/money-weighted/).

Time-weighted return separates the effects of external cash flows and needs valuations at the relevant subperiod boundaries.
See the [Portfolio Performance time-weighted return documentation](https://help.portfolio-performance.info/en/concepts/performance/time-weighted/).

The XIRR convention uses dated cash flows and a 365-day year.
See [Microsoft's XIRR documentation](https://support.microsoft.com/en-us/excel/functions/xirr-function).

Multiple acceptable XIRR answers can exist, and an iterative calculation can fail to find an answer.
See [Microsoft's cash-flow calculation guidance](https://support.microsoft.com/en-us/excel/go-with-the-cash-flow-calculate-npv-and-irr-in-excel).
