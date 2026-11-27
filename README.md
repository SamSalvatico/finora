# Financial Life

A local, single-user tracker for manually recorded investment history and independent bank/broker cash snapshots. All amounts are EUR.

## Run locally

Requires Node 26.13+ and npm. From this directory:

```sh
npm ci
npm run build
npm start
```

Open **http://127.0.0.1:3000**. Stop with Ctrl+C; closing the browser or restarting the server retains records. For development, `npm run dev` runs Fastify and Vite together; open **http://127.0.0.1:5173**. Both bind to loopback. `PORT` changes the backend port and the development API proxy; Vite uses port 5173.

The SQLite database is **`data/financial-life.sqlite`**, resolved from the working directory, outside build output and ignored by Git. `FINANCIAL_LIFE_DB=/absolute/path/history.sqlite npm start` selects another file. Rebuilding never replaces the database. Incremental SQL migrations run transactionally at startup.

## Enter history

Start in **Accounts & instruments**. Give accounts distinct names; create each ETF, bond, stock, certificate or fund once, sharing its ID across accounts. ISIN entries are normalized to uppercase and checked without regard to letter case. Existing histories are never merged automatically. Choose EUR per-unit or percentage-of-nominal quotation before entering dependent records. Tracking dates control report inclusion; empty boundaries are open-ended.

Keep **Asset type** (the instrument's form) separate from **Exposure** (what it invests in). Stocks allow Equity only. Bonds allow Government bonds, Corporate bonds, Mixed, Other or Unspecified. ETFs, funds and certificates allow those plus Equity and Money market. Existing instruments start as Unspecified; new stocks default to Equity. Changing asset type clears an incompatible exposure. These classifications do not assign or calculate taxes.

Optionally choose a **Default broker** for each instrument in **Accounts & instruments**. Selecting that instrument for a new transaction preselects its broker; you can override the account. Existing transactions retain their recorded accounts. Existing instruments start without a default broker; CSV imports can assign one using `default_broker`.

Both tables show the latest cash snapshot or price date. A **Stale** badge marks dates older than the shared cutoff in calendar days, using the browser's local date. Dates exactly at the cutoff are not stale. Missing observations show **No snapshot** or **No price**; accounts that do not hold cash show **Not applicable**.

The badge is hidden when an account's tracking end date is today or earlier, or an instrument has been fully sold or redeemed across all accounts. Remaining quantities use transactions dated today or earlier. Partial sales and repurchased holdings still show stale badges when their prices are old. Observation dates remain visible.

Copy the root `.env.sample` to `.env` and set `VITE_STALE_AFTER_DAYS` (default 7). Use a whole number of days, including zero. Missing, blank or invalid values use 7. Restart development mode after a change; for production, rebuild the UI with `npm run build`. This setting belongs in the root `.env`, separate from `server/.env`. The active cutoff appears above the tables.

In Transactions, Prices or Cash snapshots:

- Use **Tab / Shift+Tab** between fields. Search accounts/instruments by name, ISIN or ID; arrows move through matches, **Enter** selects, and **Escape** closes the list.
- **Enter** in a row saves it and starts another. Account, instrument ID, action and editable date are retained; focus returns to the date. **Alt+N** starts a new row. **Escape** cancels an unsaved edit.
- Dates use **DD/MM/YYYY**. Decimals accept comma or dot without thousands separators. Fields and navigation pause while a save is pending. Inputs are preserved after errors; select an error to return to its field. In-memory entry, paste, account and instrument drafts survive navigation between views, but unsaved drafts are not durable across a browser refresh.
- Use Edit/Delete for corrections. Deletions require confirmation. Earlier/Later controls reorder transactions within the same account, instrument and date. Changes that make any later disposal oversell are rejected entirely and identify the conflicting transaction.
- Purchase fees are included in weighted-average cost. For percentage quotations, quantity is nominal amount. Optional **Total paid / Total received** is the actual settlement total, already including the fee; it overrides the calculated total.

Saving a new transaction also records its quote as the instrument price on that date when no price exists. This applies to manual entry, pasted batches, and CSV imports. Existing daily prices are preserved; the first saved transaction supplies a missing same-day price. The quote is used directly, without fees or settlement adjustments. Transaction and price save together or neither saves. Editing or deleting a transaction leaves price observations independent; edit prices separately. Cash snapshots remain independent.

## Paste spreadsheet rows

Choose **Paste rows**, paste tab-separated text, then **Preview rows**. Columns, in order:

| View | Columns |
| --- | --- |
| Transactions | Date, Account, Instrument, Action, Quantity or nominal amount, Quote, Fee, Actual total, Note |
| Prices | Date, Instrument, Quote |
| Cash | Date, Account, Balance |

Use `buy`, `sell` or `redemption`. Trailing transaction fee/actual total/note cells may be blank or omitted; a blank fee means zero. ISO `YYYY-MM-DD` dates are also accepted on paste. Blank account/instrument cells inherit entry context or the preceding resolved row. Filled references must identify an existing ID, ISIN or unambiguous name. Unknown/ambiguous references require explicit selection; nothing is silently created.

Changing the pasted source clears the previous preview and requires **Preview rows** again. Correct preview cells with the keyboard, then **Review changes**. Paste drafts are kept separately for each entry view. The preview shows normalized values, resolved entities, sequence, errors and potential duplicates. Check each legitimate duplicate explicitly. Existing price/cash dates require an explicit edit instead of an overwrite. **Save batch** revalidates current storage and saves all rows in one transaction, or saves none and preserves the draft.

## Read reports

Select From and To dates and account/asset-type filters, then choose **Update reports** to apply them together. Holdings are valued at the To date. **All recorded history** applies the selected filters and expands the range from the first matching record through today (or a later recorded date). Cash remains a separate category. Reports use transactions and observations on or before each date, carried forward with their source dates. Missing prices or cash make the combined valuation **incomplete**: the known subtotal is separate, chart points have gaps, and full wealth comparisons are unavailable. Explicit zero balances and zero holdings are known values. For a broker that never holds cash, edit it in **Accounts & instruments** and turn off **This account holds cash**. Its investments remain included, while its cash is excluded without a missing-snapshot warning. Existing snapshots are retained and become reportable again if the setting is enabled. Existing and newly imported accounts hold cash by default. Older observations retain their visible dates; there is no automatic pricing.

Unrealized profit/loss is recorded value minus remaining purchase cost, before sale fees and taxes. Period wealth change includes new savings and is **not investment return**. A zero starting value has no percentage change.

## Verify

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Node tests cover decimal financial histories, input normalization, migrations/reopening, HTTP validation, corrections, atomic batches and report completeness. Browser checks use a separate temporary SQLite database and the production build. Playwright needs loopback/browser access; when using a nondefault `PLAYWRIGHT_BROWSERS_PATH`, set it for installation and test execution alike.

Verified on macOS arm64 with Node 26.13.0 and npm 11.20.0: clean locked install, native SQLite loading/reopening, type checking, production build, 28 Node/API checks and 17 Chromium workflows. Production HTTP was additionally checked across server and browser restarts, including historical rollback, independent cash, corrected totals, local-origin write protection and desktop/mobile rendering.

Automatic imports/pricing, FX, tax calculations, income ledgers, backup/restore actions, PDF reports and return attribution are deferred. The server computes reports from source records on request; no background jobs or persistent derived-data caches are required. A report request loads source records once and advances holdings and observations in date order.

The final independent review identified delayed-save draft/duplicate risks, stale pasted-source review, and repeated work in long-range reports. All four findings were fixed with regression checks. The report fixture with eight holdings, 20,000 observations and 366 output dates completed in approximately 21 ms on the verified local runtime.

Follow-up regression checks cover case-insensitive ISIN conflicts, preservation and saving of metadata edits across navigation, and consistent application of cash report filters.

## CSV imports

The Import screen documents every column and provides a downloadable template for accounts, instruments, cash snapshots, transactions, and prices. Each file may contain at most 300 data rows. Import accounts and instruments first, then transactions, cash snapshots, and prices; transaction imports supply missing prices on their dates; reports may remain incomplete until cash snapshots are added. Use ISO dates and dot-decimal numbers, and declare EUR or leave currency blank.

Import previews never overwrite existing records. Identical identified records are skipped; conflicts must be corrected in the app or the source file. Transaction references are optional, case-sensitive, and unique within an account. Stable references make recurring imports predictable; without them, financial matches require an explicit keep-or-skip decision. A skipped duplicate does not acquire a reference. If a save response is lost, use Retry save: it repeats the same import identity, so a committed import is not inserted again. If data changes after preview, preview it again before saving.

Instrument CSV files accept an optional `exposure` column: `unspecified`, `equity`, `government-bonds`, `corporate-bonds`, `money-market`, `mixed` or `other`, constrained by `asset_type`. Omit it or leave it blank to preserve an existing instrument's classification; new instruments default to `unspecified` (`equity` for stocks). Conflicting classifications require an explicit edit in Accounts & instruments.

Instrument CSV files also accept an optional `default_broker` column containing an existing broker account's unambiguous name or internal ID. Names match without regard to letter case; bank accounts are rejected. Omit it or leave it blank to preserve an existing assignment or leave a new instrument unassigned. The preview shows the resolved broker name. A different broker on an existing instrument is a conflict and requires an explicit edit in Accounts & instruments.


## EODHD price imports

Copy `server/.env.sample` to `server/.env`, then set `EODHD_API_KEY` before starting the app. The server loads this file at startup; values already set in the process environment take precedence. Restart the server after editing the file. Configure an instrument’s optional Market, EODHD ticker and EODHD exchange, then confirm that its quotation convention matches the provider listing. Market is descriptive and does not select an exchange. The app checks the listing currency is EUR; it does not convert currencies or quote units. Access to listings and history depends on your EODHD subscription. Each uncached lookup can use one listing-metadata call and one historical-price call; multiple instruments sharing a listing reuse the same lookup within a fetch.

On Fetch prices, select a date and instruments, fetch their exact-date daily closing prices, and review results before saving. Weekends, market holidays and closes not yet published return no price. Existing different observations require explicit replacement; failed rows do not prevent saving successful rows.

`EODHD_MIN_PRICE_DATE_GAP_DAYS` sets the minimum calendar-day distance between the requested date and the last successfully fetched price date for an instrument (default 7). For example, after a successful November 20 fetch, November 14–26 are blocked, and November 13 and 27 are allowed. Waiting does not change these dates. The exact retained result can be reviewed again without another request; a failed request can be retried. Enter other prices manually. Changing the ticker, exchange or quotation convention clears the confirmation and retained result.
