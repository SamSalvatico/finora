# F06 Monthly review workspace discovery

Status: Discovery complete; ready for implementation planning.
Started and approved on 2026-11-29 using `grill-with-docs`.
Feature tracker: [F06](../planned-features.md#f06-monthly-review-workspace).

## Requested behavior

Provide a monthly workflow to review financial records, compare holdings with broker statements, and resolve missing or outdated observations.

## Settled dependencies

F01–F05 discovery is approved. Approval does not establish that a feature is implemented.

- [F02](f02-broker-cash-adjustment.md): cash snapshots are independent observations. Optional transaction-linked adjustments produce calculated cash.
- [F03](f03-investment-return-measurement.md): actual income receipts are separate records. They do not automatically change broker cash.
- [F05](f05-bond-maturity-coupon-calendar.md): expected gross bond payments remain separate from actual net receipts and explicit receipt confirmation.
- F05 schedule CSV import is deferred. F03 income CSV import remains approved.

## Agreed requirements

The user confirmed Q1–Q3 in round 1, Q4–Q7 in round 2, Q8–Q11 in round 3, and Q12–Q15 in round 4.
The user approved the consolidated requirements in Q16, round 5.

### Q1 Review period and progress

Each review covers one calendar month.
Save progress separately for each account and show an overall month status.
Default to the previous complete month. Allow earlier months and preparation for the current month.
Account inclusion is defined in Q4. Completion rules are defined in Q8.

### Q2 Review coverage

Guide the user through applicable checks for cash balances, investment quantities, missing or outdated prices, recorded income, and bond payment confirmations.
Link to the relevant financial records and correction tools.
Investment return and allocation planning are supporting views; their approval is not required to complete a review.

### Q3 Statement evidence

Use manually entered statement comparison values in the first version.
Retain the statement balance date, statement reference, and optional notes with the evidence across restarts.
Keep the statement issue date optional, as defined in Q12.
Statement files remain outside the application initially.
Statement uploads, PDF extraction, and automatic statement matching are deferred.

### Q4 Account inclusion

Include every account active during the month.
Also include closed accounts with relevant holdings, cash, transactions, income, or bond payment items.
Missing data does not exclude an active account.
Apply cash checks only where cash tracking is enabled.
Allow an account to be marked Not applicable with a required reason. Keep that decision visible.

### Q5 Statement comparisons

Use month-end cash and investment quantities as the main statement comparisons.
Compare end-of-day cash per account and units or nominal amounts per instrument.
Include instruments present in either recorded holdings or the entered statement positions.
Require explicit confirmation that statement positions are fully entered before treating an omitted position as zero.
Check missing or outdated market prices separately.
Statement market-value reconciliation is deferred.

### Q6 Cash evidence and corrections

Show statement cash, any existing same-date snapshot, and calculated cash before applying a new statement snapshot.
Show the estimate's baseline date and explain its incomplete coverage.
Saving statement evidence alone does not change financial records.
Offer a separate, explicit action to create or correct the cash snapshot.
Retain the comparison made before that action.
A difference does not automatically prove an error or create a cash adjustment.

### Q7 Income and bond payments

Show income received during the month, bond payments scheduled during the month, and older bond payments still awaiting resolution.
Reuse F05 receipt states and actual-record links.
Keep expected gross amounts separate from actual net receipts and count combined settlements once.
A cash match or completed monthly review must not automatically confirm a bond payment.
Require an explicit check that statement income has been entered.
An empty income list does not establish that no income was received.

### Q8 Completion with exceptions

Completion means every applicable check was inspected.
Resolve each issue or explicitly accept it with a reason.
Missing statements, missing prices, unresolved differences, and pending payments may remain as documented exceptions.
Show Completed with exceptions separately from Completed. Neither status certifies that all financial data is correct.
Require explicit account completion, followed by explicit month completion.
Every account must first be completed or marked Not applicable.
Keep current-month reviews open until the month has ended.

### Q9 Completion evidence and later corrections

Preserve what the user checked while financial records remain editable.
Retain compared values, source references and dates, check decisions, exception reasons, and completion time.
A relevant correction marks affected accounts and months Needs review.
Relevant changes include statement evidence, historical transactions, cash snapshots, prices, account scope, or linked bond confirmations.
Preserve earlier completion evidence and require explicit reconfirmation.
Unrelated later activity leaves completed reviews unchanged.
The boundary decision is recorded in [ADR 0009](../adr/0009-preserve-monthly-review-completion-evidence.md).

### Q10 Observation warnings

Assess price observations against the review's month-end date.
Use the latest price on or before month-end and show its source date.
Reuse the existing configurable age limit, which defaults to seven calendar days.
A price is outdated only when its age exceeds that limit.
Exclude later prices and distinguish missing prices from zero.
For cash, identify whether an observation is actually dated at month-end.
An older snapshot or calculated estimate does not establish observed month-end cash.

### Q11 Comparison precision

Compare cash in EUR cents, using the existing rounding rule: half up.
Compare quantities using the full recorded decimal precision, not two-decimal display rounding.
Show enough digits to explain differences. Apply no hidden tolerance.
A statement-rounding explanation may be recorded as an exception.

### Q12 Statement dates

Distinguish the statement balance date from its optional issue date.
Use the balance date for comparisons.
A statement issued in November with October 31 balances supports the October month-end review.
A statement describing October 30 supports only that date. Compare it with October 30 records.
Retain missing month-end evidence as an exception rather than treating earlier balances as month-end balances.
Any cash snapshot created from that statement must use its actual balance date.

### Q13 Workspace and review history

Provide a dedicated Review view with month selection, an account summary, applicable checks, differences, exceptions, and links to corrections.
Save draft evidence and check decisions across restarts.
Allow manual reopening and retain each completed review version.
After corrections, require reconfirmation of affected checks and explicit completion again.
Preserve earlier completion versions.
Deletion of completed review history and a full audit log of every financial-record edit are deferred.

### Q14 Later months

Each month has independent checks, with access to earlier exceptions and continued visibility of unresolved bond payments.
Recheck the new month's evidence and observations.
Keep earlier exception summaries accessible without copying old statement values or automatically accepting the same exception again.
Continue showing older unresolved bond payments under F05.
Earlier monthly reviews do not need to be completed before reviewing a later month.

### Q15 Incomplete statement entry

Allow incomplete or unidentified statement positions to be saved as evidence with a visible unresolved state.
Preserve the statement's instrument label and entered quantity.
Require explicit identification of the corresponding instrument before calculating its quantity difference.
Provide access to existing instrument-entry tools when needed.
Do not silently discard an unidentified position, invent a transaction, or claim a complete match.
Missing values remain unknown; explicit zero remains zero. Permit negative cash observations.
An unresolved position requires correction or a documented exception before completion.

## Completion and correction contract

Draft progress, account completion, and overall month completion remain separate.
The user inspects every applicable check and records a decision before completing an account.
Unresolved issues need explicit acceptance and reasons; they remain visible as exceptions.
An account marked Not applicable needs a visible reason under Q4.
The month can be completed only after it has ended and every account is completed or marked Not applicable.
A completed month with accepted exceptions shows Completed with exceptions.
Completion must not silently convert exceptions into resolved issues or bond receipt confirmations.

Completion evidence retains the basis of each completed version even when a referenced source record changes or is deleted.
Relevant changes mark affected accounts and months Needs review; unrelated later activity does not.
Current comparisons use corrected financial history, while earlier completion evidence remains available as historical evidence.
The user reconfirms affected checks and explicitly completes the account and month again.
Reopening or completing a review does not lock financial records.

## Acceptance examples

- Given that today is 2026-11-29, opening the workspace defaults to the October 2026 review.
- The user can open September 2026 or prepare November 2026. Account progress and overall month status remain separate.
- After entering a statement date, reference, comparison values, and notes, restarting the application preserves that evidence.
- The review links to applicable record corrections. It does not require approval of investment return or allocation planning results.
- A closed broker account with a late income receipt remains in the relevant monthly review. Missing data does not hide an active account.
- Marking an account Not applicable requires a reason, which remains visible in the review.
- If recorded holdings contain 10 ETF units and the statement position contains 9, show both quantities and the difference.
- An omitted statement position remains unknown until the user confirms that all statement positions are entered.
- A EUR 1,000 baseline minus a EUR 200 linked purchase gives EUR 800 calculated cash. EUR 850 statement cash shows a EUR 50 difference.
- Saving that EUR 850 as statement evidence preserves financial records. A separate explicit snapshot action retains the earlier EUR 800 comparison.
- A scheduled coupon with EUR 100 expected gross and EUR 74 actual net remains two separate amounts. Their difference does not establish underpayment.
- A matching cash balance or completed review does not confirm an unconfirmed coupon. Actual-record evidence remains necessary under F05.
- An inspected missing statement can remain as an accepted exception with a reason. The account shows Completed with exceptions, not Completed.
- The current month cannot be completed before it ends, even if every account check has been inspected.
- Correcting September purchases can invalidate October's checked holding quantity. Mark the affected account and month Needs review and retain prior completion evidence.
- A new unrelated November purchase does not invalidate a completed October review.
- For an October 31 review with the default cutoff, an October 24 price is not outdated; an October 23 price is outdated.
- A November 1 price cannot supply the October 31 review's price. A missing eligible price stays missing rather than becoming zero.
- Recorded quantity 3.12345 versus statement quantity 3.12 shows a difference of 0.00345, even when existing tables display both as 3.12.
- A statement issued November 3 with October 31 balances supports October's month-end comparison. Its issue date does not change the balance date.
- An October 30 statement is compared with October 30 records. Missing October 31 evidence remains an exception, and a new snapshot uses October 30.
- Reopening a completed October review and completing it again retains both completion versions and their supporting evidence.
- If a source transaction is deleted, retain the values checked in the earlier completion version and mark affected current reviews Needs review.
- An unfinished September review does not block October's review. October requires its own evidence and exception decisions.
- An older unconfirmed coupon remains visible in later reviews. An earlier monthly exception does not confirm its receipt.
- An unidentified statement position retains its entered label and quantity. Its difference remains unavailable until the instrument is identified.
- An unresolved statement position can be accepted only with a documented exception; it must not disappear from the review.
- Negative statement cash is valid evidence. A blank value remains unknown, while an entered zero is known.

## Explicit limitations

- The first version does not store statement files, extract PDF data, or automatically match statements.
- Statement market-value reconciliation is deferred. Investment quantities and cash are the primary comparisons.
- Saving review evidence does not automatically correct financial records or create cash adjustments.
- Completion records the user's inspection and accepted exceptions. It does not certify complete or correct financial data.
- Completing a review does not lock financial records or prevent later corrections.
- Deletion of completed review history and a full audit log of every financial-record edit are deferred.
- Earlier statement balances do not establish month-end balances. Missing month-end evidence requires an exception.
- Earlier review values and accepted exceptions are not automatically copied into a later month's checks.
- F06 does not change the settled F02 distinction between observed cash and calculated cash.
- F06 does not change the settled F05 distinction between expected gross payments and actual net receipts.

## Final confirmation

The user confirmed the consolidated requirements in Q16 on 2026-11-29.
All interview questions and the final shared-understanding review are complete.
F06 is ready for implementation planning. This session contains discovery and documentation only.
Proceed to F07 backup and restore discovery.
