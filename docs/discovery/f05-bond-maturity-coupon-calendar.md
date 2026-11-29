# F05 Bond maturity and coupon calendar discovery

Status: Discovery complete; ready for implementation planning.
Started and approved on 2026-11-29 using `grill-with-docs`.
Feature tracker: [F05](../planned-features.md#f05-bond-maturity-and-coupon-calendar).

## Requested behavior

Show upcoming bond coupon payments and principal repayments, with expected events separate from recorded receipts.
Use manual schedules and holding-based forecasts, with explicit per-account confirmation linked to actual records.

## Agreed requirements

The user confirmed Q1–Q3 in the first round, Q4–Q7 in the second round with schedule CSV import explicitly deferred, Q8–Q11 in the third round, and Q12–Q15 in the fourth round.

### Q1 Instrument scope

Cover individual bonds, including coupon payments and principal repayment at maturity.
Fund distribution forecasts and certificate payout rules are outside the first version.

### Q2 Schedule source

Use manually defined payment dates and expected gross amounts per unit or nominal amount, entered from issuer or broker information.
Automatic issuer-data retrieval, interest-rate forecasts, and complex day-count calculations are outside the first version.

### Q3 Expected versus received

Scheduled payments remain estimates until explicitly linked to actual payment records.
Confirm receipt by linking the appropriate F03 income record or redemption transaction.
Reaching a scheduled date must not automatically create income, redemptions, or cash adjustments.

### Q4 Schedule structure and amount basis

Each bond has one schedule shared across accounts, containing coupon rows and one final maturity repayment.
Each row has a payment date, payment type, expected gross amount, and optional note.
Enter the amount for that individual payment as EUR per unit, or EUR per 100 nominal for percentage quotations.
Scheduled principal repayments in instalments are outside the first version.

### Q5 Unknown amounts and precision

Allow a payment date to be recorded before its amount is known. Keep unknown amounts distinct from zero.
Known amounts must be nonnegative. Preserve the entered per-unit precision and round only the calculated forecast for display.

### Q6 Holding quantities

Use recorded quantities per account, with a visible quantity reference date and optional quantity overrides.
Default the reference date to the day before payment, capped at today for future events.
Allow an explicit reference date or a per-account quantity override based on broker information.
Show quantity assumptions clearly as estimates.
Using the day before payment by default keeps a same-day redemption from erasing its expected maturity payment.

### Q7 Schedule workflows

Support manual schedule entry, editing, and deletion in the first version.
The user explicitly deferred schedule CSV import, including its preview and duplicate-review workflow, for now.
Changing or deleting a schedule must preserve actual income and redemption records.
This deferral applies to F05 schedules and does not change F03's approved income CSV import scope.

### Q8 Gross forecasts and net receipts

Show expected gross payments and actual net receipts as separate, clearly labelled amounts.
Do not automatically treat a lower net receipt as an underpayment or infer tax and fee amounts from the difference.

### Q9 Receipt status

Track receipt status explicitly per account: Unconfirmed, Partly received, Received, or Not expected.
Partly received and Received require linked actual records. Not expected requires a note.
Passing the scheduled date adds an unconfirmed-payment indicator without claiming that payment was missed.

### Q10 Combined settlements

Allow one redemption record to link to both the expected principal repayment and a coupon included in that settlement.
Show the combined actual total once, without inventing a principal/coupon split or creating another income payment.
Require actual-record links to match the bond and account.

### Q11 Corrections and review

Relevant schedule, quantity, or actual-payment changes recalculate estimates and flag previously confirmed events for review.
Preserve actual financial records when schedules change.
If a linked actual record is deleted or becomes incompatible, remove its confirmation evidence and require review.

### Q12 Calendar view

Add a Calendar view with an agenda grouped by month, initially showing the next 12 months.
Include date, account, bond, payment-type, and receipt-status filters.
Provide a list of past events awaiting confirmation.

### Q13 Reminders

Use in-app indicators in the first version.
Show payments due within 30 days, due today, and past events awaiting confirmation when the app is open.
Email, operating-system, and browser push notifications are deferred.

### Q14 Forecast totals

Keep scheduled gross coupon totals and principal repayment totals separate.
When amounts are unknown, show the known subtotal and the number of unknown components; do not present a partial subtotal as complete.
Do not subtract net receipts from gross forecasts to infer an unpaid balance.

### Q15 Missing schedules and historical relevance

Keep incomplete schedules editable and visible as data-quality items.
Flag held bonds with missing schedules or maturity details.
Preserve relevant events for closed accounts and sold holdings when reference quantities, overrides, or actual-payment links justify them, even with a zero current holding.

## Schedule and forecast contract

Schedule rows belong to an existing bond instrument and are shared across accounts.
Allow multiple coupon rows and at most one final maturity repayment row.
A schedule can be saved while incomplete; a missing maturity row remains a visible data-quality item.
Amounts apply to each individual payment, not an annual coupon rate.
Preserve the instrument's quotation basis and do not silently reinterpret schedule amounts if metadata changes.
Use manually entered payment dates without automatic weekend, holiday, interest-rate, or day-count adjustments.

| Instrument quotation | Entered gross amount basis | Account forecast |
| --- | --- | --- |
| Per-unit | EUR paid per held unit for that payment | Eligible quantity × entered amount |
| Percentage of nominal | EUR paid per EUR 100 nominal for that payment | Eligible nominal amount × entered amount / 100 |

The entered amount can be unknown or a nonnegative decimal, including zero.
Do not round per-unit amounts to cents before multiplying by the account quantity.
When eligible quantity is positive and the entered amount is unknown, the gross forecast is unknown, not zero.
Use existing decimal and display conventions; aggregate known unrounded forecasts before display.

For each payment, use its explicit quantity reference date when provided; otherwise use the day before the payment date.
Cap a future reference date at today when deriving a quantity from recorded holdings.
Use end-of-day recorded holdings at that effective reference date, independently for each account.
An explicit per-account quantity override replaces that derived quantity, including when the override is zero.
Show the reference date, effective quantity date, derived or overridden quantity, and forecast basis.
Preserve overrides until the user changes or removes them; do not change actual holdings to match an override.

Future estimates assume the recorded reference quantity remains applicable. Scheduled maturity alone does not record a redemption or alter future holdings.
A reference-date quantity is a forecast assumption; it does not automatically determine issuer-specific entitlement from settlement rules.
Prices and cash snapshots are not needed when quantities and schedule amounts are known.

Build account rows from relevant reference-date history, explicit overrides, saved receipt decisions, or actual-record links.
Do not limit the calendar to today's positive holdings or accounts active on the payment date.
Keep issuer schedule rows available for editing even when no account currently has a relevant forecast.
Do not invent zero-value payments for missing schedules or claim that no income is expected merely because no schedule is configured.

## Receipt and review contract

Receipt states belong to a specific expected payment and account.
Default to Unconfirmed. Partly received and Received require at least one compatible actual-record link; Not expected requires a note.
Use F03 coupon receipts for separate coupon income and recorded redemption transactions for principal repayments.
A redemption can also provide coupon evidence when the user explicitly identifies that coupon as included in its combined settlement.
Actual receipt dates can differ from scheduled dates; show both without changing the actual record.
Do not confirm receipt from matching amounts, a calendar date, or a cash snapshot alone.

Actual links are references to the existing records, not new copies of payments.
Deduplicate actual amounts by source-record identity whenever a record covers multiple expected components.
Show a combined settlement total once with its covered components; leave component actual amounts unallocated when no breakdown exists.
Linking a combined redemption never creates a second coupon income flow for F03 or a second cash adjustment for F02.

Keep expected gross amounts, actual net amounts, and receipt state distinct.
Receipt state is the user's explicit confirmation; do not derive it from the difference between gross and net.
Relevant corrections recalculate forecasts and mark previously confirmed events as needing review.
If the last valid actual link is removed, the event cannot remain currently confirmed as Received or Partly received.
Keep compatible evidence available during review and require reconfirmation when its supporting values change.
Deleting a schedule row removes its forecast metadata and associations while preserving all actual income and redemption records.

Use the scheduled payment date to group agenda rows, and display linked actual receipt dates separately.
Date/account/bond/payment-type calendar controls define forecast scope. Apply the existing table-filter rule: receipt-status filters and table searches narrow visible rows without silently changing the scope totals.
Label totals as scheduled gross amounts for their selected scope; they are not remaining receivable balances.
Keep coupon and principal subtotals separate. Exclude per-account Not expected components from scheduled gross totals.
For every unknown applicable component, show a count and a known subtotal rather than a complete total.
Past Unconfirmed or Partly received events, and events needing review, remain visible in the awaiting-confirmation workflow.
Received or Not expected events without a review flag do not create a missing-confirmation reminder.
Refresh date-based indicators when the app is used; no external notification or background payment execution is required.

## Decision tree

| Branch | Resolution |
| --- | --- |
| Instrument scope | Q1 and Q4: individual bonds, coupon rows, and one final maturity repayment; no scheduled principal instalments |
| Schedule data | Q2, Q4, Q5, and Q15: manual dates and amounts, quotation basis, precision, zero/unknown amounts, and incomplete schedule visibility |
| Holding attribution | Q6 and Q15: per-account historical quantities, reference dates, future estimates, overrides, and relevant closed/sold holdings |
| Actual payments | Q3 and Q8–Q10: evidence links, explicit receipt states, gross/net presentation, and combined settlements counted once |
| Entry and corrections | Q7 and Q11: manual workflows, CSV deferral, actual-record preservation, recalculation, and confirmation review |
| Calendar workflow | Q12–Q14: monthly agenda, filters, in-app indicators, awaiting-confirmation history, and separate coupon/principal subtotals |
| Simulation boundary | Q3: forecasts do not create income, redemptions, or cash adjustments |

All interview questions are settled. The user confirmed the consolidated requirements and acceptance examples in the final shared-understanding review.

## Acceptance examples

These examples describe expected behavior for implementation and verification. They are not executed software tests.
Unless specified otherwise, amounts entered for payment schedules are gross EUR and forecasts use recorded quantities without overrides.

| Scenario | Expected result |
| --- | --- |
| Percentage-quoted bond; nominal quantity EUR 10,000; coupon amount EUR 2 per EUR 100 nominal | Expected gross coupon EUR 200; do not multiply by a market price |
| The same quantity, with a coupon amount of EUR 1.125 per EUR 100 nominal | Expected gross coupon EUR 112.50; preserve the three-decimal per-100 amount |
| Per-unit bond; 10 units; coupon amount EUR 20 per unit | Expected gross coupon EUR 200 without inferring face value from a market quote |
| Percentage-quoted bond; nominal quantity EUR 10,000; maturity amount EUR 100 per EUR 100 nominal | Expected principal repayment EUR 10,000, separate from any coupon on that date |
| The same schedule is held as nominal EUR 10,000 in account A and EUR 5,000 in account B; coupon basis EUR 2 | One shared schedule row produces account forecasts EUR 200 and EUR 100; scheduled coupon total EUR 300 |
| Nominal quantity changes from EUR 10,000 to EUR 7,000 before the effective reference date; coupon basis EUR 2 | Expected coupon changes from EUR 200 to EUR 140 for that account |
| A full redemption is recorded on the payment date; the preceding day's nominal quantity was EUR 10,000 | The default reference date still produces the expected maturity payment for EUR 10,000 nominal; the recorded actual redemption remains separate evidence |
| Today is 29 November 2026; payment is due 15 December 2026; no explicit reference date | Default requested reference is 14 December, effective quantity date is 29 November; later future-dated transactions do not alter today's estimate |
| A coupon is due 15 December; explicit reference date is 10 November; nominal EUR 10,000 was held then but fully sold on 20 November | Preserve the expected coupon based on the reference quantity, despite today's zero holding |
| Derived nominal quantity EUR 7,000; override EUR 8,000; coupon basis EUR 1.125 | Forecast EUR 90 using the labelled override; recorded holdings remain EUR 7,000 |
| A known positive quantity has an unknown per-unit payment amount | Show the payment date and unknown forecast amount; add an unknown component to the relevant subtotal |
| A known positive quantity has a known zero payment amount | Forecast is known zero, not unknown; no income or redemption record is automatically created |
| Known gross coupons EUR 200 plus one unknown applicable coupon; known principal EUR 10,000 | Show coupon known subtotal EUR 200 with one unknown component; show principal separately as EUR 10,000 |
| Expected coupon gross EUR 200; linked net F03 receipt EUR 150; user confirms Received | Show gross EUR 200, actual net EUR 150, and Received. Do not infer underpayment, tax, or fees |
| Expected principal EUR 10,000 and coupon EUR 200; one actual redemption total EUR 10,150 includes both | Link both components to that record; show combined net EUR 10,150 once without a split or additional F03 income/F02 cash effect |
| User selects Partly received or Received without compatible actual evidence, or Not expected without a note | Reject that receipt-state change without altering financial records |
| A linked actual record belongs to another bond or account | Reject the incompatible link; preserve the actual record |
| An actual receipt date is later than the scheduled payment date | Keep the scheduled agenda date and display the actual receipt date separately |
| The scheduled date passes with no linked actual record | Show awaiting confirmation; do not claim an issuer payment was missed or automatically create a receipt |
| A linked receipt is deleted or moved to another bond/account | Remove its compatible confirmation evidence and flag the event for review; it cannot remain currently confirmed without evidence |
| A schedule amount, reference quantity, or linked payment amount changes after confirmation | Recalculate the affected forecast and require review of the old confirmation; preserve actual records and manual overrides |
| A schedule is deleted | Remove forecast metadata and associations only; retain recorded income and redemptions |
| A held bond has no schedule or no final maturity entry | Show missing/incomplete schedule information; do not fabricate payment dates or zero receipts |
| The account is closed or the current holding is zero, but a reference quantity, override, saved receipt decision, or actual link remains relevant | Preserve the relevant event in calendar history and confirmation workflows |
| Market prices or cash snapshots are missing | Continue quantity-based forecasts when reference quantities and payment terms are known |

Also verify these agreed behaviors:

- Save incomplete schedules, but reject a second final maturity repayment row for the same bond.
- Multiple coupon amounts can vary by payment date; a maturity-only schedule needs no invented coupon rows.
- Manual dates remain unchanged by weekend or holiday assumptions.
- Per-account overrides accept nonnegative quantities including zero, remain visibly labelled, and do not modify investment transactions.
- Changing forecast data or confirming receipt does not modify F03 return inputs or F02 cash calculations.
- A combined actual-record identity is counted once even when linked to several expected components.
- Receipt status is per account; confirming account A's payment does not confirm account B's payment.
- In-app date indicators do not send emails, operating-system notifications, or browser push messages.
- F05 has no schedule CSV import in the first version; F03 income CSV import remains in its approved scope.

## Relationship to other features

- [F03](f03-investment-return-measurement.md) defines actual dividend/coupon receipts used in return calculations.
- [F01](f01-realized-profit-loss.md) and [F02](f02-broker-cash-adjustment.md) preserve actual settlement totals, including embedded income or tax effects.
- Forecast events must not imply that income, principal, or broker cash was actually received.
- F01–F04 have completed discovery and await implementation planning; their requirements do not imply implemented functionality.

## Current behavior relevant to discovery

- [Instrument metadata](../../shared/contracts.ts) has no maturity, coupon, payment-date, entitlement-date, redemption-price, or face-value-per-unit fields.
- Percentage quotations treat holding quantity as nominal amount; per-unit quotations treat quantity as units. Bonds can use either convention.
- [Holding replay](../../server/finance.ts) reconstructs dated quantities per instrument and account from recorded purchases, sales, and redemptions.
- Transactions have one date, with no separate settlement date. A same-day redemption can reduce the end-of-day quantity to zero.
- [CSV imports](../../shared/imports.ts) support existing records and metadata, but no bond schedule records.
- There are no implemented payment forecasts, confirmation links, entitlement rules, or reminder services.
- F03's approved income model records actual net EUR receipts. Actual settlement totals can include embedded coupons without a separate breakdown.

## Final review

The user confirmed that these requirements and examples match the shared understanding of F05 on 2026-11-29.
Discovery is complete. Use these requirements as input to implementation planning when F05 is selected for implementation.
The user requested a fresh session for the remaining discoveries: F06 monthly review workspace, then F07 backup and restore.

## Reference concept

Coupon interest and principal repayment are distinct bond payment components.
See the [Investor.gov introduction to bonds](https://www.investor.gov/introduction-investing/investing-basics/investment-products/bonds-or-fixed-income-products/bonds).
