# EODHD price imports

Status: approved by the user on 2026-11-27, including final confirmation of shared understanding. Product implementation has not started.

## Confirmed scope

Confirmed by the user on 2026-11-27:

- Configure an optional free-text Market on an instrument, independently of its optional EODHD ticker and exchange. The two EODHD fields must be supplied together or both left blank. Use text inputs; validate the provider listing when fetching.
- Provide a dedicated page with a requested date, defaulting to yesterday (changed after initial approval), and instrument selection with select-all and deselect-all controls.
- Include every instrument with both fields configured, including instruments without a current holding. Exclude instruments missing either field.
- Fetch prices only on explicit user action. Scheduled background updates are outside this version.
- Show a preview of successful and failed lookups. Store price observations only after explicit confirmation.
- Start with all instruments unselected.
- Use ordinary daily close, not adjusted close.
- Require the exact requested date. Disallow future dates. A weekend, holiday, or unpublished close for today produces a no-price result, without substituting an earlier observation.
- Preserve the EUR-only scope. Verify EUR through provider listing metadata. Because EODHD does not reliably identify quotation units, require explicit user confirmation in the instrument form that the listing uses the instrument’s quotation convention; changing the listing or convention clears confirmation and retained results. Introduce neither FX conversion nor guessed scaling. Confirmed by the user after the initial design approval.
- Skip existing observations whose numeric quote is identical. For a different existing quote, show both the existing and fetched values and require an explicit replacement selection, initially unchecked. This applies equally to transaction-seeded and manually entered observations.
- Allow individual successful rows to be deselected before saving. Failed lookups do not block saving the chosen valid rows; persist that chosen subset atomically.
- Use individual historical EOD requests per distinct configured listing with limited concurrency.
- Configure the key through the backend `EODHD_API_KEY` environment variable. Show configuration status in the UI; keep the key out of browser storage and logs and make all provider requests server-side.
- Extend instrument CSV imports with optional `market`, `eodhd_ticker`, and `eodhd_exchange` columns. Omitted or blank optional fields preserve values for existing instruments, following the existing CSV contract. Validate the resulting EODHD field pair together.
- Revalidate affected existing prices and instrument pricing configuration before save. A change requires updated review, reusing fetched data when still applicable.

## Automatic price-date spacing

Confirmed in Q17: restrict requests whose requested price date is fewer than seven calendar days from the price date of the instrument's last successful automatic fetch. This compares observation dates, not elapsed time between API requests. The default minimum gap is seven days, configured through `EODHD_MIN_PRICE_DATE_GAP_DAYS`. This name replaces the earlier suggested elapsed-time cooldown setting. The user can obtain and enter prices manually for blocked dates.

A valid, compatible exact-date response counts as success even if the preview is discarded. No-price results, provider errors, and invalid or incompatible data are failures and introduce no spacing restriction. Failures leave the previous successful reference unchanged: after success for November 20 and failure for November 27, November 27 is retryable while November 21 remains blocked.

For a last successful price date of November 20 and a seven-day minimum gap:

| Requested price date | Another provider request |
| --- | --- |
| November 13 | Allowed: exactly seven days earlier |
| November 14–26 | Blocked: fewer than seven days away |
| November 27 | Allowed: exactly seven days later |

Waiting does not unblock a nearby observation date. A subsequent success moves the reference to that fetch's price date; it is the last successful fetch, rather than necessarily the greatest historical price date.

The user explicitly requested that this policy remain easy to change. Keep the comparison in one clearly named, documented function, such as `isAutomaticPriceDateAllowed(requestedDate, lastSuccessfulPriceDate, minimumGapDays)`. Pass the configured interval to it; do not duplicate the rule in routes, persistence, and UI or hard-code seven in multiple places. Compare calendar days without local-time or daylight-saving effects. Enforcement belongs on the backend; the UI explains its result. This is a design requirement, not application code added during the interview.

## Retained results and listing changes

- Persist the last successful fetched result and its price date separately from saved price observations. Fetching changes this retrieval state even when the user does not confirm a financial-data save.
- Retain that result across navigation and app restarts. For its exact date and unchanged pricing configuration, reopen a preview using the retained result without another provider request. Reuse does not move the spacing reference.
- A blocked nearby date without a retained matching result remains blocked. Explain the requested date, reference price date, configured minimum gap, and availability of manual entry.
- A new successful provider fetch replaces the retained last-success result and spacing reference. A failed fetch preserves both.
- Changing either the EODHD ticker or exchange invalidates the retained result and resets spacing history for the new listing. Clearing the pair likewise removes the old listing's active retrieval state. Editing the descriptive Market does not affect pricing history.
- Persist this state on the backend and enforce spacing before making provider requests, including concurrent requests from multiple browser tabs. UI state alone cannot enforce the restriction.

## Preview and confirmation

Show each instrument's name, configured EODHD listing, requested date, fetched quote when available, existing quote for that same instrument/date when present, proposed action, and an explicit failure or restriction reason when applicable. Distinguish new observations, unchanged observations, possible replacements, failed lookups, blocked dates, and reused retained results.

Successful new observations can be selected for saving. Identical existing quotes are skipped. Replacements require explicit selection with the existing and proposed values visible. Failed and blocked rows cannot be saved as observations. Before committing, recheck relevant configuration and existing values; if the review is stale, require an updated review without another provider request wherever the retained data still applies. Save the confirmed subset atomically. Retrying a save must not duplicate changes or invoke EODHD again.

Use the existing [glossary](../../../GLOSSARY.md): an instrument is independent of its holdings, and dated market values are price observations.

## Acceptance scenarios

- A Market value alone does not make an instrument eligible; a configured EODHD field pair does, even without current holdings.
- Opening the page selects no instruments. Select-all and deselect-all work; no provider call occurs before explicit fetch.
- A weekend or unavailable same-day close yields no exact-date price, without substituting another date or creating a successful-fetch reference.
- A non-EUR quote or an unverifiable quotation convention cannot become a successful result or saved observation.
- Ordinary close is used even when adjusted close differs.
- An existing different price is shown alongside the fetched quote and survives unless replacement is explicitly selected.
- Successful selected rows can be saved while other rows fail; a save failure leaves the entire selected subset unchanged.
- With a November 20 reference, November 13 and 27 are allowed; November 14 through 26 are blocked. Elapsed waiting does not change those boundaries.
- Discarding a successful preview still establishes the reference; reopening its retained exact-date result after restart requires no new provider call.
- Failure for an allowed date does not erase an earlier successful reference and does not prevent retrying that allowed date.
- A ticker or exchange change resets active retrieval state; a Market edit does not. A pricing-configuration change after preview requires updated review.

## Remaining decisions

No open product-design questions remain. The user confirmed this shared design on 2026-11-27.

## Research informing the interview

- EODHD supports both a [single-instrument historical endpoint](https://eodhd.com/financial-apis/api-for-historical-data-and-volumes) and a [bulk date endpoint](https://eodhd.com/financial-apis/bulk-api-eod-splits-dividends). Current [quota documentation](https://eodhd.com/financial-apis/api-limits) charges one call per single-instrument EOD request, versus 100 plus the symbol count for selected-symbol bulk requests. These costs informed the accepted choice of per-symbol requests.
- Historical EOD supplies a trading date, close, and adjusted close. Adjusted close incorporates corporate-action adjustments. Same-day availability depends on the listing and publication delay. The bulk endpoint can substitute a prior trading date; a response date must therefore be checked.
- Historical EOD price rows do not establish currency. [Listing metadata](https://eodhd.com/financial-apis/exchanges-api-list-of-tickers-and-trading-hours) is needed to check currency; exchange-wide defaults are insufficient. Quote denomination also matters, including pence versus pounds. This tracker currently assumes EUR and has both per-unit and percentage quotation conventions.
- Current prices have one observation per instrument/date, with no stored provenance. Transaction entry seeds a missing observation from its transaction quote, so a later EOD fetch can encounter a different existing quote. Manual creation rejects existing observations; CSV review skips identical quotes and rejects differing quotes. This flow adds explicitly reviewed replacements.
- Reports already use the latest observation on or before a reporting date, preserving its actual date. Recording a prior trading session under the requested date would change that meaning.
- The current transaction-seeding behavior is documented in README.md and implemented in server/records.ts, but older statements in docs/design.md and the CSV design say transactions do not create observations. Those statements are stale; this interview does not change transaction-entry behavior.

Research checked on 2026-11-27. EODHD access remains dependent on the configured subscription; no real API key was requested or used during research.
