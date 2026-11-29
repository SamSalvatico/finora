# F02 Optional broker cash adjustment discovery

Status: Discovery complete; ready for implementation planning.
Started and approved on 2026-11-29 using `grill-with-docs`.
Feature tracker: [F02](../planned-features.md#f02-optional-broker-cash-adjustment).

## Requested behavior

When entering a new instrument transaction and selecting its broker account, offer a checkbox to subtract the transaction total from that account's cash.
The cash adjustment is optional for each transaction.

The existing product keeps recorded cash snapshots independent of investment transactions.
F02 preserves those observations and adds optional transaction-linked adjustments for calculated cash balances.

## Agreed requirements

The user confirmed Q1–Q3 in the first round, Q4–Q6 in the second round, Q7–Q11 in the third round, and Q12–Q15 in the fourth round.

### Q1 Cash direction and amount

Purchases decrease broker cash. Sales and redemptions increase broker cash by the net proceeds.
Use the actual settlement total when provided. Otherwise, calculate the amount using the quote, quotation convention, and fees.
Purchase fees increase the cash paid; disposal fees reduce the cash received.
Use signed disposal proceeds consistently with [F01](f01-realized-profit-loss.md): when fees exceed quoted disposal value, the resulting adjustment decreases cash.
An actual settlement total of zero is authoritative and produces a zero cash adjustment.

### Q2 Initial entry scope

For new transactions, offer the checkbox during manual creation in the first version.
Pasted batches and CSV imports retain their current cash behavior.
Q12 extends the scope to individual manual edits, including edits to imported transactions.

### Q3 Checkbox default

Start unchecked for every new transaction, including consecutive entries for the same broker.
Require an explicit choice for each transaction.

### Q4 Cash history model

Checked transactions create dated cash adjustments linked to those transactions.
Preserve manually recorded cash snapshots.
Calculate cash from the latest snapshot plus subsequent selected adjustments, and label the resulting balance as calculated.
A later manual snapshot becomes the new starting balance.

A EUR 10,000 snapshot on 1 November followed by a checked EUR 1,000 purchase on 5 November gives EUR 9,000 calculated cash.
The original snapshot remains EUR 10,000.

### Q5 Eligible accounts

Creating or enabling an adjustment requires a broker account with cash tracking enabled.
Existing adjustments are retained when tracking is disabled, as agreed in Q14.
Allow removing an existing adjustment during a manual edit even when cash tracking is disabled.

### Q6 Effective date

The cash adjustment takes effect on the transaction's recorded date, including for backdated transactions.
Use one transaction date in the first version. A separate settlement-date field is outside the initial scope.

### Q7 Same-day snapshots

A cash snapshot represents the account's end-of-day balance, including transactions on that date.
Calculate cash using only linked adjustments dated strictly after the latest eligible snapshot and on or before the report date.
Keep adjustments dated on or before that snapshot for their transaction links and historical calculations; do not add them on top of the snapshot.

A EUR 5,000 snapshot and a checked EUR 1,000 purchase both dated 5 November produce EUR 5,000 cash for that day.

### Q8 Missing starting balance

Allow a checked transaction to save when no starting cash snapshot exists.
Record the adjustment, but show cash as unknown until a suitable snapshot establishes a balance.
Do not assume an initial zero balance or infer earlier balances from a later snapshot.

### Q9 Negative calculated balances

Allow saving when the calculated cash balance becomes negative, with a warning.
A negative estimate can indicate missing deposits or an outdated snapshot.

### Q10 Corrections and deletion

Editing a transaction updates its linked adjustment's amount, date, and account.
Deleting the transaction removes its linked adjustment.
Recalculate affected cash history from the corrected records. Later manual snapshots remain authoritative.
Apply the account eligibility rules in Q14 and Q15 when an account changes.

### Q11 Save consistency

Save the transaction and its adjustment together: save both or neither.
Retrying the same uncertain save returns the existing result without inserting another transaction or adjustment.
A deliberately new transaction can have identical financial details.

### Q12 Adjustment choice during individual edits

Allow users to enable or disable a cash adjustment when manually editing an individual transaction, including one originally pasted or imported.
This extends the initial creation-only scope in Q2. Bulk paste and CSV imports still create no adjustments automatically.
During editing, show the transaction's saved choice. The unchecked default in Q3 applies to new transactions.

### Q13 Preview and source dates

Before saving, show the signed cash change, the starting snapshot's date, and the resulting calculated balance when known.
Show “Unknown” if no starting snapshot exists, and explain when a snapshot already covers the adjustment.
Keep the original observation date visible. A new adjustment must not make an old snapshot appear fresh.

Label the preview's effective date so a backdated adjustment is not presented as a current-date balance change.
A later snapshot can preserve the current reported balance while an earlier period changes.

### Q14 Disabling cash tracking

Retain existing cash adjustments when account cash tracking is disabled.
Exclude the account's cash from Reports and restore its calculated cash history when tracking is re-enabled.
Existing adjustments continue to follow transaction corrections while hidden.
Do not enable new adjustments until the account is eligible again.

### Q15 Ineligible account changes

Moving an adjusted transaction to an ineligible account requires the user to disable its adjustment or select an eligible broker.
Do not silently discard the adjustment during the account change.
Block changing a broker account into a bank account while that account has linked cash adjustments.
The user must remove those links explicitly first, even if snapshots already cover their cash effects.

## Cash calculation rule

For account A at report date D, select its latest cash snapshot dated on or before D.
If no such snapshot exists, cash is unknown.
Otherwise, add the signed adjustments for that account dated strictly after the snapshot and on or before D.

Purchases contribute the negative paid amount; sales and redemptions contribute their signed net disposal proceeds.
Use the actual settlement total when present, including zero. Otherwise, apply the quotation convention and fees.
Retain existing validation of entered transaction amounts.

This is an estimate based on selected transactions and snapshots. It can omit unchecked transactions, deposits, withdrawals, income, or other unrecorded cash movements.
Adding, editing, or deleting a snapshot recalculates derived balances without changing transaction links.
Removing a snapshot can expose adjustments previously covered by it, using the preceding snapshot as the starting balance when one exists.

## Decision tree

| Branch | Resolution |
| --- | --- |
| Transaction actions | Q1: purchases decrease cash; disposals apply signed net proceeds |
| Entry workflows | Q2 and Q12: manual creation and individual edits; bulk paste and CSV import do not create adjustments |
| Checkbox behavior | Q3 and Q12: unchecked for new entries; saved choice during edits |
| Cash history | Q4, Q6, and Q7: linked adjustments, transaction dates, preserved end-of-day snapshots, and snapshot resets |
| Account eligibility | Q5, Q8, Q9, Q14, and Q15: eligible brokers, unknown starting balances, negative balances, and later eligibility changes |
| Consistency | Q10 and Q11: correction synchronization, deletion, atomic saves, and retry behavior |
| Reporting | Q4, Q7, Q13, and Q14: calculated labels, snapshot coverage, dated previews, source dates, and excluded accounts |

All interview questions are settled. The user confirmed the consolidated requirements and acceptance examples in the final shared-understanding review.
The cash history decision is recorded in [ADR 0007](../adr/0007-optional-transaction-linked-cash-adjustments.md).

## Acceptance examples

These examples describe expected behavior for implementation and verification. They are not executed software tests.
Use existing decimal calculation and display conventions; do not round adjustments before summing them.
Dates below refer to November 2026 unless stated otherwise.

| Scenario | Expected result |
| --- | --- |
| Snapshot EUR 10,000 on day 1; checked purchase of 10 units at EUR 100 with EUR 5 fees on day 5 | Adjustment −EUR 1,005; calculated cash EUR 8,995 on day 5; snapshot remains EUR 10,000 |
| The same purchase has actual settlement total EUR 1,010 | Adjustment −EUR 1,010; calculated cash EUR 8,990; do not add fees again |
| Snapshot EUR 1,000 on day 1; a valid checked sale of 10 units at EUR 120 with EUR 5 fees on day 5 | Adjustment +EUR 1,195; calculated cash EUR 2,195 |
| Snapshot EUR 5,000 and checked EUR 1,000 purchase both dated day 5 | Cash EUR 5,000; retain the adjustment link without applying it on top of the same-day snapshot |
| Snapshot EUR 10,000 on day 1; checked purchase EUR 1,000 on day 5; snapshot EUR 9,200 on day 8; checked purchase EUR 200 on day 9 | Cash EUR 9,000 on day 5, EUR 9,200 on day 8, and EUR 9,000 on day 9 |
| In the preceding scenario, correct the day 5 purchase to EUR 1,100 | Day 5 cash becomes EUR 8,900; day 8 and day 9 values remain EUR 9,200 and EUR 9,000 |
| In that corrected scenario, delete the day 8 snapshot | The day 1 snapshot becomes the baseline; day 9 cash becomes EUR 8,700 |
| No cash snapshot exists; save a checked purchase | Save the transaction and adjustment; cash remains unknown |
| The first snapshot is on day 8, after a checked purchase on day 5 | Day 5 cash remains unknown; day 8 uses its recorded snapshot without subtracting the earlier purchase again |
| Snapshot EUR 100 on day 1; checked EUR 150 purchase on day 5 | Save with a warning; calculated cash −EUR 50 |
| A checked transaction has actual settlement total zero | Preserve the user's enabled adjustment choice; cash change is zero regardless of quoted value or fee |
| A valid checked disposal has zero quoted value, EUR 5 fees, and no actual settlement total | Adjustment −EUR 5, consistent with signed net disposal proceeds |
| Move an adjusted purchase from eligible broker A to eligible broker B | Remove its effect from A and apply it to B from the recorded date, subject to each account's snapshots |
| Move an adjusted transaction to a bank or a broker with cash tracking disabled | Require the adjustment to be disabled or an eligible broker selected before saving |
| Manually edit a previously imported transaction and enable cash adjustment | Create one linked adjustment; the bulk import itself still has no automatic cash effect |
| Disable an existing adjustment, or delete its transaction | Remove that adjustment and recalculate affected balances; keep all manual snapshots |
| Disable broker cash tracking and correct an adjusted transaction | Retain and synchronize its adjustment, hide cash from Reports, and restore recalculated history when tracking is re-enabled |
| Retry a create request whose successful response was lost | Return the saved transaction and adjustment without applying either twice |
| Deliberately save a second transaction with identical financial details | Treat it as a separate save and apply each enabled adjustment once |

Also verify these agreed behaviors:

- New transaction forms always start unchecked; editing a transaction loads its saved adjustment choice.
- A failed save leaves neither a partial transaction nor a partial adjustment. Preserve atomicity with existing transaction-created price observations.
- Removing a link remains possible when its broker has cash tracking disabled.
- Changing a broker account into a bank is blocked while any linked adjustments remain, including zero-value or snapshot-covered adjustments.
- Baseline snapshot dates remain visible and continue to determine observation freshness.
- Backdated and future-dated adjustments affect only applicable report dates; later snapshots remain authoritative.
- Reports use the calculated cash balance wherever that account's cash is included, including combined asset totals and history.
- Report table filters remain display-only and do not change cash calculations.
- Existing accounts without linked adjustments retain their previous cash valuation behavior.

## Current behavior relevant to discovery

- [Cash records](../../shared/contracts.ts) are absolute balance observations with an account, date, and balance. They have no transaction link.
- [The database](../../server/migrations/001-initial.sql) permits one cash snapshot per account and date.
- [Reports](../../server/reports.ts) carry forward the latest eligible snapshot without applying transaction amounts. Missing snapshots make cash unknown.
- Reports describe end-of-day values and have no intraday ordering between transactions and snapshots. See [the current design](../design.md).
- Accounts can disable cash tracking while retaining investment holdings and stored cash observations.
- [Manual saves](../../server/records.ts) save transaction rows and missing daily prices atomically. They currently write no cash and have no durable request receipt for retrying an uncertain save.
- Existing cash validation permits negative balances. Transaction validation requires an existing account but does not restrict the account to a broker.

## Final review

The user confirmed that these requirements and examples match the shared understanding of F02 on 2026-11-29.
Discovery is complete. Use these requirements as input to implementation planning when F02 is selected for implementation.
The user chose to continue with F03 discovery, investment return measurement.
