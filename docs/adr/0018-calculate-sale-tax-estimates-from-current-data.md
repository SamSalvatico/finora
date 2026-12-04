# Calculate sale tax estimates from current data

Superseded by [ADR 0020](0020-estimate-disposal-tax-before-withholding.md).

Calculate each estimate from the saved sale and the current rate settings each time the user views it. Use the existing net disposal proceeds and weighted-average purchase cost so the inputs match the recorded gain. An entered broker settlement takes priority even when it includes withheld tax. This lets rate changes and corrections to the transaction history update estimates for earlier sales.
