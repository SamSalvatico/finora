# Simplify Reports and add instrument details

## Reports overview

Put the period controls first. Show starting value, ending value, wealth change, and the Asset history chart together. Open Asset history by default. Keep the 12-month default, the existing presets, custom dates, and shared account, asset-type, and cash controls. Add **Last 6 months**. It ends today and starts on the same calendar day six months earlier, or the last day of that month if needed.

Remove the introduction, repeated dates and filter summaries, instructions that repeat control labels, and the separate holdings summary above the chart. Show the applied scope once when needed to identify the displayed results. When an update fails, make it clear that the previous results are still on screen.

Show a short warning when required valuation data is missing. Label known subtotals and preserve gaps in the chart. Replace the standalone Holdings and source observations section with **View source data** under Asset history. Keep dated holdings, cash balances, historical values, and their source dates there. Add one **How reports are calculated** link for methodology.

## Other reports

| Report | Display |
| --- | --- |
| Allocation and concentration | Keep the chart and accessible values by exposure. Remove the grouping selector and table search and filters. Keep the shared report scope and existing rules for missing values and allocation percentages. |
| Unrealized profit/loss | Keep the chart and instrument values at the report end date. |
| Investment return | Keep the instrument table. Remove the top summary table, By account table, XIRR column, and alert panels. Rename **Recorded income** to **Dividends and coupons**. Display unavailable values in the affected cells. Make the cash-flow audit available on demand. |
| Realized profit/loss | Show total realized profit/loss and the sales and redemptions table. Move calculation paragraphs to the methodology link. |

Link each instrument name in Investment return to its detail page. Give the disposal proceeds cell a distinct background when its signed total is positive. Keep the amount and its column label readable so color is supplementary. The total includes sales and redemptions in the selected period. It uses recorded settlements when present and the existing quote-based fallback otherwise.

## Instrument details

Open a read-only page for the instrument with the applied Reports period and account selection. Show the instrument name, its holdings at the end date, and its purchases, sales, redemptions, dividends, and coupons in that period. Identify the account for each row and show the holdings breakdown by account. Opening **All history** starts at the first matching record for the instrument and selected account scope. **Last 6 months** uses the same dates as Reports. Both shortcuts keep the account selection. Returning to Reports restores its selected filters and open sections.

For each sale or redemption, show its date, account, quantity, trade quote, recorded fee, proceeds, and allocated purchase cost. Compute the cost with the existing weighted-average logic, including purchases before the selected period and the recorded order of trades on the same day.

| Figure | Calculation |
| --- | --- |
| Gain before sale fees | Quoted proceeds before disposal fees minus allocated purchase cost. Use the instrument's quotation convention. |
| Recorded gain | Broker settlement minus allocated purchase cost. When settlement is blank, use quoted proceeds less the disposal fee. An entered zero is a valid settlement. |
| Estimated gain after tax | For sales with a configured rate, subtract the sale fee and allocated purchase cost from quoted proceeds. Deduct estimated tax on the positive part of that gain. Use the instrument override or the asset-type rate and round the tax to EUR cents. Show **Unavailable** for redemptions or an unset rate. |
| Gain percentages | Divide each gain by allocated purchase cost. Show **Unavailable** when that cost is zero. |

Label whether the proceeds came from a broker settlement or the quote and fee. A broker settlement can combine withholding, fees, and income. The after-tax estimate uses the quote and recorded sale fee, so withholding inside a settlement has no effect on the estimate.

## Acceptance checks

- Reports opens with the last 12 months and one open chart. Selecting **Last 6 months** applies the dates without clearing account, asset-type, or cash settings. On August 31 in a non-leap year, the shortcut starts on February 28.
- The history chart and its source data distinguish missing values from zero. Allocation is fixed to exposure and the charts and tables remain usable by keyboard.
- The Investment return instrument table shows dividends and coupons and highlights positive proceeds only. Each instrument link opens the correct detail page. Check a sold-out instrument and one held in two accounts.
- Instrument shortcuts preserve the account scope. A sale inside the period uses cost from purchases before the period. For €5,000 allocated cost, €5,500 quoted proceeds, and €5,420 received, show €500 and 10% before sale fees, and €420 and 8.4% recorded. Check redemptions, percentage quotations, zero settlement, and zero allocated purchase cost.
