# Navigation and estimated sale tax

## Navigation

Group the browser and macOS destinations by task. Hide Review and Planning from the menu and retain their saved data for later use.

| Group | Destinations in order |
| --- | --- |
| Portfolio | Reports, Bond calendar |
| Records | Transactions, Investment income, Cash snapshots, Price history |
| Manage | Accounts & instruments, Import, Automatic pricing, Sync, Settings |

Use the destination labels in the page headings. Keep the existing selection highlight and visible keyboard focus. At narrow browser widths, use the same groups in the Menu disclosure. Close the menu after selection and put keyboard focus on the destination heading.

## Sale rates

Add a **Sale tax rates** section to Settings. Show a default percentage field for each asset type. Add an optional **Sale tax rate override** to the instrument editor under Accounts & instruments. Show the inherited rate beside the override field so the user can see what clearing the override will do.

Use the instrument override when present. Otherwise, use the default for the instrument's current asset type. Accept decimal rates from 0% through 100%. A blank override inherits the default. A blank default leaves that asset type unconfigured. An explicit 0% is a valid rate at either level. Start existing and new datasets with rates unset.

Save the rates with the financial dataset and include them in financial backups and sync. Restore older backups with rates unset. Preserve rates when a compatible Android client syncs, restores, or edits instrument metadata. Apply the existing access rules for financial settings and use the shared data layer for validation and storage. The first release puts the rate controls and estimate display in the browser and macOS interface.

## Estimate for a saved sale

Show **Estimated sale tax** after a manual sale is saved and when the user opens a saved sale. Use the saved transaction ID to read the estimate. Sales entered through paste, import, or sync use the same calculation when opened. Show the proceeds used, allocated purchase cost, resulting gain or loss, applicable rate, and rate source. The estimate is a read-only value and covers recorded `sell` transactions.

1. Use **Total received** if the sale has an entered broker settlement, including €0. The amount already includes any fees reflected in the settlement.
2. Otherwise, calculate proceeds from the saved sale quote and quantity, using the instrument's quotation convention, and subtract the recorded sale fee.
3. Use the existing allocated purchase cost for that instrument and broker account, including purchase fees through the weighted-average calculation. Use the recorded order for transactions on the same day.
4. Subtract the allocated purchase cost from proceeds. Multiply the positive part of the result by the current sale tax rate. Round the estimate to EUR cents after calculation. A loss or break-even sale with a configured rate gives €0.00.

If the rate is missing, show **Set a sale tax rate to see an estimate** with a link to the rate settings. If loading fails after a save, keep the save confirmation and allow the estimate to be loaded again. In the estimate details, label the source as **Broker settlement** or **Sale quote less fees**. When the broker settlement is used, explain that the amount may include withholding.

Read the current rate and current transaction history whenever the estimate is loaded. Changes to rates or corrections to earlier purchases can change estimates on earlier sales. See [ADR 0018](../../adr/0018-calculate-sale-tax-estimates-from-current-data.md).

| Saved sale | Allocated purchase cost | Rate | Estimated sale tax |
| --- | ---: | ---: | ---: |
| €15.00 received | €10.00 | 26% | €1.30 |
| €13.70 received after withholding | €10.00 | 26% | €0.96 |
| €15.00 quoted value, €1.00 fee, settlement blank | €10.00 | 26% | €1.04 |
| €15.00 received after the rate changes | €10.00 | 30% | €1.50 |

## Verification

- Check the destination labels, groups, current selection, and keyboard navigation at wide and narrow browser widths.
- Check the sale save and reopen flows, including a save that succeeds when the estimate read fails.
- Check settlement precedence, quote-based proceeds for both quotation conventions, partial sales, fees, loss, same-day corrections, rate changes, a missing rate, and an explicit 0% override.
- Check that older backups restore with unset rates and that both rate settings survive backup, restore, sync, and instrument edits on a compatible Android client.
