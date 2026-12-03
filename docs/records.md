# Enter and find records

Follow the [first-report tutorial](first-report.md) to try these tasks with fictional data.

## Add accounts and instruments

Open **Accounts & instruments**. Give each account a unique name. Create one instrument for each investment, even if you hold it in more than one account. Vault In Time checks ISINs without regard to letter case.

Set **Quotation convention** before you enter transactions or prices. For **Percentage of nominal**, enter the nominal amount in the quantity field. Set tracking dates to control when an account appears in reports. Leave a date blank to keep that boundary open.

**Asset type** is the form of the instrument, such as an ETF or a bond. **Exposure** describes what the instrument invests in. Vault In Time shows the exposure options for the selected asset type. If a change makes the exposure incompatible, Vault In Time uses the default exposure for the new asset type.

Set **Default broker** to select a broker automatically when you enter a new transaction for the instrument. You can change the account before you save the transaction.

## Record trades, prices, and cash

Open **Transactions**, **Price history**, or **Cash snapshots**. Use **Add** to open a closed form.

- Enter dates as `DD/MM/YYYY`. Use a comma or a dot as the decimal separator. Omit thousands separators.
- Use Tab and Shift+Tab to move between fields. Search for accounts or instruments by name, ID, or ISIN where applicable. Use the arrow keys to highlight a match. Press Enter to select it.
- Select **Save and add another** to enter a series of records. The form keeps the applicable date, account, instrument, and action. Press Alt+N to start a new row.
- Press Escape to close an open search list or cancel an unsaved edit. Save your changes before you refresh the page.
- Use **Edit** or **Delete** to correct saved records. Use **Earlier** or **Later** to change the order of same-day trades for the same account and instrument. Vault In Time rejects a change if a later disposal would exceed the available quantity.

Purchase fees increase the weighted-average purchase cost. If you enter **Total paid** or **Total received**, Vault In Time uses that amount as the settlement total, including the fee.

A new transaction supplies the price for its date if no price exists. Vault In Time saves the transaction and the price together. Edit prices separately if you later change or delete a transaction.

Select **Adjust broker cash** in the transaction form to preview the cash change before you save. A sale for €100 with a €5 fee adds €95 to calculated broker cash. You can also enable the adjustment when you edit a saved trade.

Vault In Time starts with the latest cash snapshot and applies selected adjustments dated after it. A cash snapshot already includes activity on its date. Without a cash snapshot, the balance is unknown. Pasted and imported trades leave this option off.

## Estimate tax on a sale

Use the web or macOS app to configure rates and view estimates.

1. In **Settings**, open **Sale tax rates** and set a default for each asset type you use.
2. To set a different rate for one instrument, edit it in **Accounts & instruments**. Enter a rate in **Sale tax rate override (%)**. Leave it blank to use the default. Enter `0` to use a 0% rate.
3. Save a sale, or edit a saved sale, to see **Estimated sale tax** and its inputs.

During a sync conflict, select **View estimate** on a saved sale.

Vault In Time uses **Total received** when you enter it. If you leave it blank, Vault In Time calculates proceeds from the sale quote and subtracts the fee. The broker settlement may include withheld tax.

Vault In Time applies the current rate to the positive gain after allocated purchase cost. Changing the rate or correcting a trade can update the estimate on a past sale. A sale with €15 received, €10 allocated purchase cost, and a 26% rate shows an estimate of €1.30.

## Record dividends and coupons

1. Open **Investment income**.
2. Select **Add income**.
3. Enter the payment date, account, and instrument.
4. Choose **Dividend** or **Coupon** for **Payment type**.
5. Enter the net EUR amount. Use a dot as the decimal separator.
6. Select **Save income**.

You can enter a zero amount or record a receipt after you sell the instrument. A receipt leaves holdings and broker cash unchanged. Keep income already included in a trade settlement in that transaction.

## Check observation dates

**Accounts & instruments** shows the latest recorded cash snapshot or price. The **Stale** badge identifies observations older than the cutoff shown above the tables. The cutoff is seven calendar days by default.

To change the cutoff, copy the root `.env.sample` to `.env`. Set `VITE_STALE_AFTER_DAYS` to a whole number of days. Restart development mode or run `pnpm build` for the production UI.

If the account has no snapshot, Vault In Time shows **No snapshot**. If the instrument has no price, Vault In Time shows **No price**. An account with cash tracking off shows **Not applicable**. Vault In Time shows the date without a **Stale** badge after a full sale or redemption. The same rule applies when an account reaches its tracking end date.

## Paste spreadsheet rows

1. Open **Transactions**, **Price history**, or **Cash snapshots**.
2. Select **Paste rows**.
3. Paste tab-separated rows.
4. Select **Preview rows**.
5. Correct errors or unresolved references.
6. Select **Review changes**.
7. Confirm any duplicate that you want to keep.
8. Select **Save batch**.

| View | Column order |
| --- | --- |
| Transactions | Date, account, instrument, action, quantity or nominal amount, quote, fee, actual total, note |
| Price history | Date, instrument, quote |
| Cash snapshots | Date, account, balance |

Use `buy`, `sell`, or `redemption`. The last three transaction columns are optional. A blank fee means zero. You can use `YYYY-MM-DD` dates in pasted rows.

Blank account and instrument cells can use the current form or the preceding resolved row. Check the resolved values in the preview. If a date already has a price or cash snapshot, edit that record in its own view.

If you change the source text, select **Preview rows** again. Vault In Time saves the batch only if all rows pass validation.

## Find saved records

Use search or open **Filters**. Values within one filter match any selected value. A row must match each active filter. Date and number ranges include their endpoints.

Click a column heading to change its sort order. Use **Restore default order** to clear the sort. Missing values appear last.

**Reset filters** clears search and filters for the current table. It keeps the sort order. A page refresh restores the default table settings. If a filter hides a record after you save it, the save message tells you.

Clear search and filters before you reorder transactions. Restore the default sort order as well. In reports, table filters change visible rows. Use the report settings to change totals and charts.
