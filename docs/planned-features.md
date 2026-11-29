# Planned features

Recorded on 2026-11-29. F01–F07 have approved discovery and implemented workflows.
Each feature section links its approved requirements and implementation evidence.
The remaining deferrals in those records still apply.

## Feature tracker

| ID | Feature | Status |
| --- | --- | --- |
| F01 | [Realized profit/loss](#f01-realized-profit-and-loss) | Implemented — verification recorded |
| F02 | [Optional broker cash adjustment](#f02-optional-broker-cash-adjustment) | Implemented — verification recorded |
| F03 | [Investment return measurement](#f03-investment-return-measurement) | Implemented — verification recorded |
| F04 | [Allocation targets and contribution planner](#f04-allocation-targets-and-contribution-planner) | Implemented — verification recorded |
| F05 | [Bond maturity and coupon calendar](#f05-bond-maturity-and-coupon-calendar) | Implemented — verification recorded |
| F06 | [Monthly review workspace](#f06-monthly-review-workspace) | Implemented — verification recorded |
| F07 | [Backup and restore](#f07-backup-and-restore) | Implemented — verification recorded |

## F01 Realized profit and loss

Show profit or loss from sales and redemptions, including holdings that have been fully disposed of.

Discovery started on 2026-11-29 with `grill-with-docs`.
Discovery completed with user confirmation on 2026-11-29.
See [F01 discovery notes](discovery/f01-realized-profit-loss.md) for approved requirements and acceptance examples.
The existing [cost model](adr/0002-weighted-average-purchase-cost.md) uses weighted-average purchase cost separately for each instrument and broker account.

Agreed across three discovery rounds:

- Report economic profit/loss from sales and redemptions using the existing weighted-average cost per instrument and broker account.
- Exclude separate dividend and coupon payments and tax calculations. Preserve and disclose income or tax effects embedded in recorded settlement totals.
- Include disposals within the selected period, including both boundary dates and fully sold holdings. Use earlier purchases to determine purchase cost.
- Show a total, summaries by instrument and broker account, and individual disposal rows with proceeds, allocated purchase cost, fees, and realized profit/loss.
- Subtract disposal fees from quoted transaction value, or use the actual settlement total directly when provided. Do not subtract fees twice.
- Recalculate affected results after edits, deletions, and transaction reordering.
- Keep in-period disposals from accounts closed before the period end. Missing cash snapshots or market prices do not block the report.
- Add a dedicated Reports section with existing report filters. Table filters change visible rows without changing report totals.
- Show EUR results and nonannualized percentages based on allocated purchase cost. Zero allocated cost gives an unavailable percentage.
- Accept zero settlement totals and negative calculated proceeds without limiting losses to purchase cost.

Implemented from the approved discovery. See [F01 implementation and acceptance evidence](implementation/f01.md).

## F02 Optional broker cash adjustment

When the user enters a new instrument transaction and selects its broker account, offer a checkbox to subtract the transaction total from that account's cash.
The adjustment must be optional for each transaction.

Discovery started on 2026-11-29 with `grill-with-docs`.
Discovery completed with user confirmation on 2026-11-29.
See [F02 discovery notes](discovery/f02-broker-cash-adjustment.md) for approved requirements and acceptance examples.

Recorded cash snapshots remain independent observations. Optional transaction-linked adjustments will produce calculated cash balances between snapshots.

Agreed across four discovery rounds:

- Purchases decrease cash; sales and redemptions apply net proceeds. Use the actual settlement total when provided, or calculate the amount from quotes and fees.
- Offer the checkbox for manual creation and individual edits, including edits to imported transactions. Bulk paste and CSV imports do not create adjustments automatically.
- Start the checkbox unchecked for every new transaction.
- Preserve manual snapshots and store linked cash adjustments. A later snapshot becomes the new starting balance; label derived balances as calculated.
- Offer the checkbox only for broker accounts with cash tracking enabled.
- Apply adjustments on the recorded transaction date, including for backdated transactions. A separate settlement date is outside the initial scope.
- Treat snapshots as end-of-day balances. Apply only adjustments dated after the latest snapshot; a same-day snapshot already includes that day's transactions.
- Allow adjustments without a starting snapshot, but keep cash unknown. Allow negative calculated balances with a warning.
- Synchronize linked adjustments after corrections and remove them with deleted transactions. Preserve later manual snapshots.
- Save transactions and adjustments atomically. Retrying the same uncertain save must not create duplicates.
- Preview the signed change, snapshot source date, and resulting balance when known. New adjustments do not refresh old observations.
- Retain and synchronize existing adjustments when cash tracking is disabled; exclude cash from Reports and restore calculated history when tracking is re-enabled.
- Require explicit adjustment removal or an eligible account when moving a transaction to an ineligible account. Block converting a broker into a bank while adjustment links remain.

The cash history model is recorded in [ADR 0007](adr/0007-optional-transaction-linked-cash-adjustments.md).
Implemented from the approved discovery. See [F02 implementation and acceptance evidence](implementation/f02.md).

## F03 Investment return measurement

Measure investment performance separately from changes caused by new savings or withdrawals.

Discovery started on 2026-11-29 with `grill-with-docs`.
Discovery completed with user confirmation on 2026-11-29.
See [F03 discovery notes](discovery/f03-investment-return-measurement.md) for approved requirements and acceptance examples.

Agreed across four discovery rounds:

- Focus on money-weighted return using XIRR. Defer time-weighted return to a later version.
- Measure invested holdings only, with overall, instrument, and account results. Exclude bank balances and uninvested broker cash.
- Use investment transactions, recorded income, and market valuations independently of the F02 cash adjustment choice.
- Add basic dividend and coupon payment records with date, account, instrument, payment type, net EUR amount, and optional note. These do not automatically change broker cash.
- Use opening market value at the end of the day before From, all cash flows from From through To, and closing market value on To.
- Missing required boundary prices make the affected return unavailable. Older carried-forward prices are allowed with source dates and warnings; future prices are excluded.
- Use existing trade history initially. New transfer and opening-position entry types are deferred; do not invent trades to fill gaps.
- Support manual income entry, CSV preview/import with duplicate review, and income editing or deletion.
- Keep settlement totals authoritative. Do not add a separate income cash flow for a receipt already included in a settlement total.
- Show “Not available” with a reason for insufficient, invalid, or ambiguous XIRR calculations. Preserve available supporting amounts and cash-flow details.
- Add a dedicated Reports section with annualized XIRR, EUR period gain, opening/closing values, and cash-flow details. Calculate aggregate rates from combined flows; warn for histories shorter than one year.
- Require existing account/instrument references and nonnegative income amounts, including zero. Attribute receipts to the investment account that earned them and allow payments after a holding is sold.
- Recalculate affected returns after income, trade, or price corrections without automatically changing broker cash.
- Retain relevant closed accounts and fully sold holdings with boundary values or period activity, including late income payments.
- State that returns depend on recorded history. A zero recorded income total does not establish that no income was earned.

The measurement boundary is recorded in [ADR 0008](adr/0008-measure-return-on-invested-holdings.md).
Implemented manual and CSV income records, historical return calculations, and Reports views. See [F03 implementation and verification](implementation/f03.md).
Cash snapshots alone do not identify external cash flows; F03 does not infer contributions or withdrawals from those snapshots.

## F04 Allocation targets and contribution planner

Let the user set allocation targets, compare them with current allocations, and simulate how a new contribution would change the allocation.

Discovery started on 2026-11-29 with `grill-with-docs`.
Discovery completed with user confirmation on 2026-11-29.
See [F04 discovery notes](discovery/f04-allocation-targets-contribution-planner.md) for approved requirements and acceptance examples.

Agreed across four discovery rounds:

- Use existing exposure categories for targets; defer instrument and asset-type targets.
- Allocate a contribution through new purchases without suggesting sales, and show remaining deviations.
- Cover invested holdings in selected accounts, excluding cash balances. Count the contribution once in projected investment value, whether funded by savings or existing cash.
- Save one target configuration with its account selection across restarts. Multiple strategies and historical target versions are deferred.
- Allow target percentages from 0 to 100 with two decimal places, totaling exactly 100%. Zero targets are valid; do not automatically redistribute invalid totals.
- Produce EUR category budgets only. The contribution is net of reserved fees; instrument choice, execution quantities, minimum lots, and commission estimates remain manual.
- Divide the contribution in proportion to positive shortfalls against post-contribution target values. Show remaining deviations when purchases cannot fully reach the targets.
- Use an explicit valuation date up to today, defaulting to today. Current saved targets apply, independently of unrelated report filters.
- Missing investment prices block recommendations; older prices are allowed with source dates and warnings. Missing cash snapshots do not block the planner.
- Keep Mixed, Other, and Unspecified as separate full-value categories. Do not estimate fund composition; show an Unspecified classification reminder.
- Accept nonnegative contribution amounts with two decimal places. A positive contribution can initialize a zero-valued portfolio; zero contribution allows comparison without purchases.
- Round budgets down to cents and distribute leftover cents by largest fractional remainder, with a stable category tie order. Allocate the complete contribution exactly.
- Add a Planning view showing before/after allocations, proposed category budgets, remaining deviations, date, and account scope.
- Persist only targets and account selection. Simulation amounts and dates remain temporary and create no financial records.
- Recalculate after source or saved-target changes without changing target percentages. New accounts require explicit selection.

Implemented and verified with F01–F03. See [F04 implementation evidence](implementation/f04.md).

## F05 Bond maturity and coupon calendar

Show upcoming bond maturities and coupon payments, with expected repayments and income clearly separated from recorded receipts.

Discovery started on 2026-11-29 with `grill-with-docs`.
Discovery completed with user confirmation on 2026-11-29.
See [F05 discovery notes](discovery/f05-bond-maturity-coupon-calendar.md) for approved requirements and acceptance examples.

Agreed across four discovery rounds:

- Cover individual bond coupons and maturity repayments. Fund distribution forecasts and certificate payout rules are deferred.
- Use manually supplied payment dates and expected gross amounts per unit or nominal amount. Automatic issuer retrieval, rate forecasts, and complex day-count calculations are deferred.
- Keep expected payments as estimates until linked to actual F03 income or redemption records. Scheduled dates never automatically create financial records or cash adjustments.
- Share one schedule per bond across accounts, with coupon rows and one final maturity repayment. Enter gross EUR per unit or per 100 nominal for each payment; principal instalments are deferred.
- Allow unknown amounts and known nonnegative amounts, including zero. Preserve per-unit precision until forecast display.
- Estimate quantities per account using a visible reference date, defaulting to the day before payment capped at today. Allow explicit reference dates and per-account quantity overrides.
- Support manual schedule entry, edits, and deletion while preserving actual financial records. Schedule CSV import is explicitly deferred; F03 income CSV scope is unchanged.
- Show gross forecasts separately from actual net receipts; do not infer underpayment, taxes, or fees from their difference.
- Track Unconfirmed, Partly received, Received, or Not expected per account. Received states need actual-record links; Not expected needs a note.
- A combined redemption may confirm both principal and coupon. Show its actual total once, require matching bond/account links, and create no duplicate income cash flow.
- Recalculate after relevant corrections and flag prior confirmations for review. Deleted or incompatible actual records no longer provide confirmation evidence.
- Add a monthly Calendar agenda, defaulting to the next 12 months, with filters and past events awaiting confirmation.
- Show in-app due-soon, due-today, and awaiting-confirmation indicators. External notifications are deferred.
- Keep scheduled gross coupon and principal totals separate; show known subtotals and unknown component counts without claiming completeness or an unpaid net balance.
- Keep incomplete schedules editable, flag missing bond terms, and retain relevant events for closed accounts or zero current holdings.

F05 implements manual schedules, account forecasts and explicit actual-record links. See [implementation details and verification](implementation/f05.md). Schedule CSV import remains deferred. Integrated verification passed 192 unit/API tests, typecheck, production build and 84 browser tests.

## F06 Monthly review workspace

Provide a monthly workflow to review financial records, compare holdings with broker statements, and resolve missing or outdated observations.

Discovery started on 2026-11-29 with `grill-with-docs`.
Discovery completed with user confirmation on 2026-11-29.
See [F06 discovery notes](discovery/f06-monthly-review-workspace.md) for approved requirements and acceptance examples.

Agreed across four discovery rounds:

- Review one calendar month with saved account progress and an overall month status. Default to the previous complete month.
- Check applicable cash balances, investment quantities, observation quality, recorded income, and bond payment confirmations, with links to correction tools.
- Keep investment return and allocation planning as supporting views without requiring their approval for review completion.
- Save manually entered statement comparison values with the statement balance date, reference, and optional notes. Keep the issue date optional. Defer uploads, PDF extraction, and automatic statement matching.
- Include accounts active during the month and relevant closed accounts. Keep Not applicable decisions visible with required reasons.
- Compare month-end cash and investment quantities, including positions on either side. Confirm complete statement entry before treating omissions as zero.
- Keep price-quality checks separate and defer statement market-value reconciliation.
- Preserve observed cash and calculated cash as distinct amounts. Record the comparison before a separate explicit snapshot correction; evidence entry alone changes no financial records.
- Review monthly income, scheduled bond payments, and older unresolved payments. Reuse F05 confirmation evidence without inferring receipt from cash matches or monthly completion.
- Require inspection of every applicable check. Allow documented exceptions and distinguish Completed with exceptions from Completed.
- Require explicit account completion and then explicit month completion, after the month has ended. Completion does not certify financial accuracy.
- Preserve completion evidence and keep financial records editable. Relevant corrections mark affected accounts and months Needs review; unrelated later activity does not.
- Assess prices at month-end, excluding later prices and preserving source dates. Reuse the configurable age limit, which defaults to seven calendar days.
- Compare cash in EUR cents and quantities at full recorded decimal precision, with visible differences and no hidden tolerance.
- Use the actual statement balance date for comparisons and any explicit cash snapshot action. Earlier balances do not establish month-end balances.
- Provide a dedicated Review view with persistent draft progress, manual reopening, and retained completion versions. Defer completed-history deletion and a full financial-record audit log.
- Keep monthly checks independent, preserve access to earlier exceptions, and continue showing older unresolved bond payments. Earlier incomplete months do not block later reviews.
- Preserve incomplete or unidentified statement positions as unresolved evidence. Require explicit instrument identification before quantity comparison, or an accepted exception before completion.

The completion-evidence boundary is recorded in [ADR 0009](adr/0009-preserve-monthly-review-completion-evidence.md).

Implemented in the Review workspace. See [F06 implementation evidence](implementation/f06.md). The approved discovery and deferrals remain unchanged.

## F07 Backup and restore

Provide a simple, unencrypted backup that can be restored easily in another instance of Financial Life.

Discovery started on 2026-11-29 with `grill-with-docs`, after F06 confirmation.
Discovery completed with user confirmation on 2026-11-29.
See [F07 discovery notes](discovery/f07-backup-restore.md) for approved requirements and acceptance examples.

Agreed across four discovery rounds:

- Include the complete retained financial dataset and data required by F01–F06, including closed accounts, exact decimals, relationships, operational history, and all retained review evidence.
- Use one versioned, unencrypted JSON file with creation time and source application version, restorable through the application on another instance.
- Replace the complete destination dataset after preview and explicit confirmation. Defer merge, selective restore, and combining backups.
- Preserve portable user settings, duplicate-prevention history, and retained provider results. Exclude secrets, deployment configuration, temporary previews, and unsaved forms.
- Keep destination credentials and deployment settings local and show relevant configuration differences before restore.
- Accept the current backup format and explicitly supported older formats through validated conversion. Reject unsupported formats or data without silent omission.
- Validate the entire file and active relationships before replacement. Preserve valid incomplete financial data and historical review references to deleted records.
- Capture one consistent saved state for export. Apply a complete replacement or keep the original dataset, with clear outcomes after interruption and safe retries.
- Create and validate one local recovery copy before replacement. Retain the dataset before the most recent successful replacement across restarts; preserve it after failed attempts.
- Provide manual controls in Settings → Backup and restore with dated downloads and a clear unencrypted-data notice. Defer scheduled backups and cloud integrations.
- Show compatibility, conversion, incoming and destination counts, incomplete-data warnings, and configuration differences. Require a new preview if either dataset changes.
- Preserve identities, links, order, and financial dates. Invalidate old previews and pending saves across tabs after replacement; do not submit old unsaved forms automatically.
- Preserve historical review versions and reassess only affected current reviews when destination behavior changes checked results. Restore without provider access or automatic receipt confirmation.
- Exclude local recovery copies and temporary restore-operation state from portable backups.
- Allow valid empty backups after explicit preview and confirmation of destination data removal, retaining the previous dataset for recovery.
- Include and verify an integrity checksum, validate before download and restore, and reject damaged or edited files. Manual backup editing is unsupported.
- Report generation or transfer failures without changing financial data or claiming a complete saved backup. Never silently omit invalid source records.

The portable-data and replacement boundary is recorded in [ADR 0010](adr/0010-portable-full-dataset-backups.md).

Implemented in Settings → Backup and restore. See [F07 implementation and verification](implementation/f07.md). The approved discovery and deferrals remain unchanged.

Encryption is outside the initial scope.

## Refine one feature at a time

1. Select a feature ID from the tracker.
2. Invoke `grill-with-docs` with this document and the selected feature ID.
3. Record the agreed requirements and link the resulting specification from that feature's section.
4. Update the feature's status as discovery, planning, and implementation progress.

Example request: “Use grill-with-docs to refine F01 in docs/planned-features.md.”
