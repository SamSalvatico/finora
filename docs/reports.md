# Read reports and plan a contribution

## Choose a report period

1. Open **Reports**.
2. Set **From date** and **To date**.
3. Select the accounts and asset types to include.
4. Select **Update reports**.

The default period is the last 12 months. A date shortcut applies the selected report settings immediately. **All recorded history** starts at the first matching record. It ends today or on the last recorded date if that date is later.

## Read the results

| Section | What it shows |
| --- | --- |
| Asset history | End-of-day values for investments, cash, and total assets. Gaps show where required values are missing. |
| Allocation and concentration | Values at the end of the period by exposure, asset type, account, or instrument. |
| Unrealized profit/loss | Recorded value minus remaining purchase cost for holdings on the To date, before sale fees and taxes. |
| Investment return | Money-weighted return (XIRR), gain in EUR, and the cash flows that contribute to the result. |
| Realized profit/loss | Proceeds from sales and redemptions in the period, less the purchase cost allocated to them. |
| Holdings and source observations | Quantities, costs, cash balances, and the dates of the prices and cash snapshots. |

Asset history opens by default. Table filters control which rows you see. Use the report settings to change the data that the totals and charts use.

### Check the valuation

Finora uses the latest available price or cash snapshot on or before each report date. Check the source dates to see how old these records are.

A missing price or cash snapshot makes the combined valuation incomplete. Finora shows a known subtotal where possible. An explicit zero is a known value. Missing cash does not prevent profit or loss calculations for fully priced investments.

If a broker never holds cash, turn off **This account holds cash** in **Accounts & instruments**. The report still includes the investments in that account.

Allocation percentages require a complete valuation, a positive total, and no negative balances. If these conditions fail, the report shows values in EUR. The report combines one instrument across accounts. Cash has its own category, except in the account grouping. Historical allocations use the current instrument classifications.

### Interpret wealth change and return

Wealth change includes new savings. Finora omits the percentage when the starting value is zero.

Investment return uses the closing value before **From date** and the closing value on **To date**. It includes trades and investment income within both dates. Finora computes aggregate XIRR from the combined cash flows. Broker cash and cash adjustments are outside this calculation.

Missing boundary prices can make the return and gain unavailable. XIRR also needs a valid spread of dates and a unique rate. Short periods show an annualization warning. Incomplete trade or income records can affect the result. See [return calculation rules](implementation/f03.md) for details.

Realized profit/loss uses weighted-average purchase cost and the recorded settlement amounts. Separate income payments stay outside this calculation. Finora does not annualize the cost-based percentage.

## Plan a contribution

1. Open Planning by adding `?view=planning` to the app address.
2. Select the accounts to include.
3. Enter target percentages for the exposure categories.
4. Check that the targets total exactly 100%. Use up to two decimal places.
5. Select **Save targets and accounts**.
6. Enter a valuation date up to today.
7. Enter the contribution in EUR after you reserve fees.
8. Select **Update plan**.

The plan compares invested holdings with your targets and suggests a budget for each exposure. It excludes cash balances. Missing prices prevent the calculation. Use a zero contribution to review your current allocation.

Finora saves the target percentages and account selection. It keeps the date and contribution amount only for the current plan. Enter any trades you make in **Transactions**. See [planning calculation rules](implementation/f04.md).
