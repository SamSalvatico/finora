# F04 Allocation targets and contribution planner discovery

Status: Discovery complete; ready for implementation planning.
Started and approved on 2026-11-29 using `grill-with-docs`.
Feature tracker: [F04](../planned-features.md#f04-allocation-targets-and-contribution-planner).

## Requested behavior

Let the user define allocation targets, compare them with current allocations, and simulate how a contribution changes the allocation.
The user supplies the targets and contribution amount.

## Agreed requirements

The user confirmed Q1–Q3 in the first round, Q4–Q6 in the second round, Q7–Q11 in the third round, and Q12–Q15 in the fourth round.

### Q1 Target categories

Define the first version's allocation targets using the existing exposure categories.
Defer targets by individual instrument or asset type.

### Q2 Contribution-only planning

Allocate the entered contribution through new purchases, without suggesting sales.
Show how the contribution moves the allocation toward the user's targets and identify remaining deviations.

### Q3 Investment scope

Targets cover invested holdings in selected accounts, excluding bank balances and uninvested broker cash.
Treat the contribution as additional money available for investment, from either new savings or existing cash.
Add the contribution once to the investment value when calculating projected allocations.

### Q4 Saved targets

Start with one saved target configuration containing the selected accounts and target percentages.
Preserve the configuration across restarts.
Multiple named strategies and historical target versions are outside the first version.

### Q5 Percentage validation

Allow target percentages from 0 to 100, with up to two decimal places.
Require the total to be exactly 100%. Allow zero targets and treat unspecified target entries as zero.
Require the user to correct an invalid total before saving. Do not automatically redistribute percentages.

### Q6 Plan detail and fees

Suggest EUR amounts per exposure category. Leave instrument selection and quantity calculations to the user.
Define the contribution as the net amount available to invest after reserving fees.
Commission estimates, minimum lots, and quantity rounding are outside the first version.

### Q7 Contribution distribution

Calculate each category's target EUR value after adding the contribution to the current investment value.
Divide the contribution in proportion to the positive shortfalls between those target values and current category values.
Categories already above those post-contribution target values receive nothing.
Show remaining deviations when purchases alone cannot reach every target.

Positive shortfalls of EUR 500 and EUR 1,500 split a EUR 1,000 contribution into EUR 250 and EUR 750.

### Q8 Valuation date

Use an explicit valuation date, defaulting to today, with past dates also available.
Apply the current saved targets to that date's holdings.
Keep the saved account scope independent of unrelated report filters. Exclude future valuation dates initially.

### Q9 Missing and stale prices

Missing prices for selected holdings block contribution recommendations.
Older prices remain usable with source dates and warnings. Never use future prices.
Target settings can still be saved. Missing cash snapshots do not block the investment-only planner.

### Q10 Mixed and unclassified exposures

Mixed, Other, and Unspecified remain separate categories whose full values count in the allocation.
Allow targets for each category. Do not estimate underlying fund composition.
Show a classification reminder for Unspecified holdings.

### Q11 Zero values and contribution validation

A zero-valued investment portfolio supports a positive contribution plan, divided according to target percentages.
A zero contribution allows target comparison without proposed purchases.
Accept nonnegative contribution amounts with up to two decimal places.
When both current investment value and the contribution are zero, allocation percentages remain unavailable.

### Q12 Cent rounding

Proposed amounts must sum exactly to the entered contribution after rounding.
Round each amount down to cents, then distribute leftover cents to categories with the largest fractional remainders.
Use a stable category order for ties.

### Q13 Planning view

Add a dedicated Planning view with a before-and-after comparison.
Show current values and weights, target weights, proposed EUR contributions, projected weights, and remaining deviations in EUR and percentage points.
Keep the valuation date and selected account scope visible.

### Q14 Simulation boundaries

Persist targets and account selection. Contribution amounts and valuation dates remain temporary simulation inputs.
Running a simulation creates no transactions or cash adjustments. Users enter actual trades separately.
Projected values describe the contribution at the selected recorded valuations, without forecasting market price changes.

### Q15 Recalculation

Changes to holdings, prices, exposure classifications, or saved targets recalculate the plan without automatically changing target percentages.
Targets remain under the user's control.
Newly created accounts require explicit addition to the saved account selection.

## Calculation contract

Use all investment holdings in the saved selected accounts at the valuation date, without adding cash balances.
Use the existing report rules for transaction dates, tracking-date inclusion, current exposure classifications, and latest prices on or before the valuation date.
Do not narrow the planner through another view's account, asset-type, cash, search, or table filters.
Keep every exposure category represented in the target settings, including categories with no current holdings.

Let V_i be a category's complete current investment value, p_i its target as a fraction from 0 to 1, and B the contribution amount.
Targets must sum exactly to 1, B must be nonnegative with at most two decimal places, and category values must be known and nonnegative.
A known zero value is valid; a missing valuation is not zero.

| Quantity | Calculation |
| --- | --- |
| Current total V | Sum of current category values V_i |
| Projected total P | V + B |
| Post-contribution target value T_i | p_i × P |
| Positive target shortfall D_i | Maximum of T_i − V_i and zero |
| Total positive shortfall D | Sum of D_i |
| Raw category contribution A_i, when B > 0 | B × D_i / D |
| Raw category contribution when B = 0 | Zero for every category |
| Projected category value | V_i plus the cent-rounded category contribution |
| Current weight, when V > 0 | V_i / V |
| Projected weight, when P > 0 | Projected category value / P |
| Remaining EUR deviation | Projected category value − T_i |
| Remaining percentage-point deviation | 100 × (projected weight − p_i) |

For valid inputs and B greater than zero, D is at least B and cannot be zero.
Allocate only to categories with a positive shortfall. Do not distribute the contribution equally or by target weight alone when existing values are nonzero.
A category above its current target percentage can still receive money if the contribution makes its post-contribution target EUR value larger than its current value.

Apply Q12 to the raw category contributions using the existing exposure category order to resolve equal fractional remainders.
Allocate all B to category budgets; do not invent an uninvested cash category for cent differences.
Use those rounded budgets to calculate projected values and remaining deviations. Keep valuation and percentage calculations unrounded until display.
Positive deviations mean above target; negative deviations mean below target.
Show any remaining deviations honestly, including those caused by cent rounding or a zero target on an existing holding.
The proportional-shortfall rule does not claim to find an optimal executable set of trades.

If V is zero and B is positive, projected contributions follow target percentages subject to cent rounding; current weights remain unavailable.
If V and B are both zero, current and projected weights are unavailable while target settings remain visible.
If B is zero and V is positive, show current allocation and deviations with zero proposed purchases.

The saved configuration requires an explicit selection of existing accounts and valid targets.
Do not silently include newly created accounts or remove an unavailable saved account from the calculation scope.
Require scope review before recommending a plan when saved account references are invalid.
Invalid target drafts do not replace the last saved valid configuration.

Show price source dates and apply the existing stale-observation cutoff relative to the valuation date.
Missing investment prices block proposed contributions; target editing remains available and any known subtotals stay clearly partial.
Missing or negative cash balances do not affect this investment-only calculation.
Category budgets are not instrument recommendations, executable quantities, or broker funding checks.

## Decision tree

| Branch | Resolution |
| --- | --- |
| Target grouping | Q1 and Q10: existing exposure categories, including Mixed, Other, and Unspecified, without inferred fund composition |
| Measurement scope | Q3, Q4, and Q8: saved account selection, investments only, and explicit valuation date independent of other report filters |
| Contribution model | Q2 and Q6: new purchase budgets by category, net of reserved fees, without proposed sales or instrument quantities |
| Saved targets | Q4, Q5, and Q15: one durable configuration, exact 100% validation, zero targets, and explicit target/account changes |
| Planning calculation | Q7, Q11, and Q12: proportional positive shortfalls, zero-value behavior, and budget-preserving cent rounding |
| Data quality | Q9 and Q10: missing/stale prices and visible unclassified holdings |
| Presentation and workflow | Q13–Q15: Planning view, before/after comparisons, temporary simulation inputs, no financial record creation, and recalculation |

All interview questions are settled. The user confirmed the consolidated requirements and acceptance examples in the final shared-understanding review.

## Acceptance examples

These examples describe expected behavior for implementation and verification. They are not executed software tests.
Unmentioned exposure categories have zero current value and zero target.
All contribution amounts are net of fees and every plan uses a valid saved account selection.

| Scenario | Expected result |
| --- | --- |
| Equity EUR 6,000 and Government bonds EUR 4,000; targets 50%/50%; contribution EUR 2,000 | Proposed amounts EUR 0/EUR 2,000; projected values EUR 6,000/EUR 6,000; weights 50%/50%; zero remaining deviations |
| Equity EUR 8,000 and Government bonds EUR 2,000; targets 50%/50%; contribution EUR 1,000 | Proposed amounts EUR 0/EUR 1,000; projected weights 72.73%/27.27%; remaining EUR deviations +2,500/−2,500 and percentage-point deviations +22.73/−22.73 |
| Equity EUR 6,000 and Government bonds EUR 4,000; targets 50%/50%; contribution EUR 10,000 | Proposed amounts EUR 4,000/EUR 6,000; projected weights 50%/50%. The initially overweight equity category can receive money because its post-contribution target is EUR 10,000 |
| Equity EUR 6,500, Government bonds EUR 2,800, Corporate bonds EUR 700; targets 50%/30%/20%; contribution EUR 1,000 | Positive shortfalls EUR 0/EUR 500/EUR 1,500; proposed amounts EUR 0/EUR 250/EUR 750 |
| Known current value zero; Equity/Government bond targets 60%/40%; contribution EUR 1,000 | Proposed amounts EUR 600/EUR 400; projected weights 60%/40%; current weights unavailable |
| Current value and contribution both zero | Proposed amounts zero; current/projected weights unavailable; preserve visible targets without dividing by zero |
| Known current values EUR 6,000/EUR 4,000; targets 50%/50%; contribution zero | Proposed amounts zero; projected weights remain 60%/40%; show +10/−10 percentage-point deviations |
| Known current value zero; Equity/Government bond targets 50%/50%; contribution EUR 0.01 | Assign EUR 0.01 to Equity under the existing category tie order and EUR 0 to Government bonds; the complete budget is allocated and deviations remain visible |
| Known current value zero; Equity/Government bond/Corporate bond targets 33.33%/33.33%/33.34%; contribution EUR 0.01 | Corporate bonds receive EUR 0.01 because their fractional remainder is largest; proposed amounts sum exactly to EUR 0.01 |
| Equity EUR 8,000 and Mixed EUR 2,000; targets 100% Equity and 0% Mixed; contribution EUR 1,000 | All proposed money goes to Equity; Mixed remains in the denominator and has a positive deviation from its zero target; no sale is suggested |
| An open selected holding lacks a price on or before the valuation date | Block contribution recommendations; identify the missing value; allow target settings to be edited and saved |
| A required price is older than the observation cutoff at the valuation date | Use the carried-forward price, retain its source date, and show the age warning |
| Cash snapshots are missing or selected accounts have negative cash | Do not block the plan or add cash to its denominator |
| A selected holding has Unspecified exposure | Include its full value in Unspecified, apply its configured target, and show a classification reminder |
| Target total is 99.99% or 100.01%, or a target is outside 0–100% | Reject saving that configuration without redistributing targets; retain the previous valid saved configuration |
| Targets total 100% but have more than two decimal places, or contribution is negative or has more than two decimal places | Reject the invalid input without silently rounding it into a different accepted value |
| User creates a new account after saving target scope | The new account is excluded until explicitly selected and saved |
| User changes an instrument's exposure or corrects a price | Recalculate current values and contributions using the selected date and scope; keep target percentages unchanged |
| User runs or changes a simulation | Create no trades, income payments, prices, or cash adjustments; only an explicit target save changes the saved configuration |

Also verify these agreed behaviors:

- Every proposed category budget is nonnegative and all budgets sum exactly to the entered contribution in cents.
- Categories with zero positive shortfall receive no budget, including zero-target categories with existing holdings.
- Investment values are complete and nonnegative before calculating recommendations; unknown values are never treated as zero.
- Historical valuation dates use current target settings and current exposure classifications, without claiming historical target versions.
- Future valuation dates are rejected and future prices or trades are excluded from past valuations.
- Targets/account selection survive restarts; contribution amount and valuation date remain temporary simulation inputs, with date defaulting to today.
- Saving targets requires valid existing account references; invalid scope is not silently narrowed.
- Changes in unrelated report filters do not alter the planner's saved scope or calculation.
- Category budgets leave instrument selection, quantities, actual execution prices, and fees to the user's separate trade-entry workflow.

## Current behavior relevant to discovery

- [Allocation grouping](../../client/report-data.ts) supports exposure, asset type, account, and instrument. Zero-quantity holdings are excluded.
- [Exposure categories](../../shared/contracts.ts) are Unspecified, Equity, Government bonds, Corporate bonds, Money market, Mixed, and Other.
- Each instrument has one current exposure classification. There is no breakdown of an instrument's underlying exposures.
- [Reports](../../client/Reports.tsx) value allocations at To and can filter accounts and asset types. Cash inclusion is a separate setting.
- Missing values, a nonpositive total, or negative selected component values make current allocation percentages unavailable.
- [Instrument metadata](../../shared/contracts.ts) has no lot size, minimum investment, quantity increment, fee schedule, or tradability fields.
- Existing transaction entry supports positive decimal quantities and per-unit or percentage-of-nominal quotations; this does not establish broker execution constraints.
- No saved target configuration or contribution planner is implemented.

## Final review

The user confirmed that these requirements and examples match the shared understanding of F04 on 2026-11-29.
Discovery is complete. Use these requirements as input to implementation planning when F04 is selected for implementation.
The user chose to continue with F05 discovery, bond maturity and coupon calendar.

## Reference concept

Target allocation compares desired category weights with current holdings and their values.
See the [Portfolio Performance rebalancing documentation](https://help.portfolio-performance.info/en/getting-started/rebalancing/).
