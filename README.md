# Finora

Finora is a local investment tracker for people who record EUR trades and cash balances across banks and brokers. Use it to see your holdings, portfolio value, and investment return over time.

This early preview runs from source in your desktop browser. Your records stay in a local SQLite database. You can enter records by hand or import CSV files. Manual entry and reports work offline after installation.

[Try the first-report tutorial](docs/first-report.md) with a fictional ETF purchase and cash balance.

![Finora Reports showing 780 EUR in tracked financial assets and a two-day asset history](docs/images/first-report.png)

If you try the tutorial, tell us where you got stuck in [GitHub Issues](https://github.com/SamSalvatico/finora/issues). See [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md) for reporting and contribution guidelines.

Finora is available under the [MIT License](LICENSE).

## Run locally

Requires Node 26.13+ and pnpm 12.18.0. From this directory:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

In another terminal, authorize first setup and open the returned private URL:

```sh
node apps/api/src/access-cli.ts setup --database "$PWD/data/financial-life.sqlite"
```

After setup, open **http://127.0.0.1:3000**. Stop with Ctrl+C; closing the browser or restarting the server retains records. For development, `pnpm dev` runs Fastify and Vite together; open **http://127.0.0.1:5173**. For Vite setup, add `--ui-origin http://127.0.0.1:5173` to the setup command. Use `recover` instead of `setup` only for explicit local PIN recovery. Both servers bind to loopback. `PORT` changes the backend port and the development API proxy; Vite uses port 5173.

The SQLite database is **`data/financial-life.sqlite`**, resolved from the repository root, including when starting from `apps/api`, outside build output and ignored by Git. `FINANCIAL_LIFE_DB=/absolute/path/history.sqlite pnpm start` selects another file. Rebuilding never replaces the database. Incremental SQL migrations run transactionally at startup.

The device PIN controls access to the local app. The SQLite database and JSON backup files are unencrypted. See [local storage and PIN recovery](docs/desktop-app-unlock.md#storage-boundary) and [backup and restore](#backup-and-restore) before entering personal records.

## macOS pilot app

Build an unsigned Apple Silicon macOS app with `pnpm desktop:package`. The current pilot appears as **Financial Life**. Recipients extract the ZIP, move the app to Applications, and open it. The app includes Node and starts the local server automatically. The interface opens in the normal browser. Data stays in `~/Library/Application Support/Financial Life/`, outside the app bundle.

Use `pnpm desktop:package -- --oauth-config /path/to/desktop-client.json` to explicitly include Google Drive application configuration. A build without this option supports local use. The pilot has no Developer ID signature or Apple notarization. Read the [macOS distribution guide](docs/macos-distribution.md) for build requirements, first launch, Google test users, updates, and verification limits.

## Workspace structure

| Path | Purpose |
| --- | --- |
| `apps/web` | React/Vite desktop interface |
| `apps/api` | Fastify application, routes, configuration, and provider integration |
| `apps/mobile` | Offline Expo Android companion and separate Drive verification app |
| `apps/desktop` | Native macOS launcher and recipient instructions |
| `packages/domain` | Platform-neutral financial rules, contracts, and calculations |
| `packages/data` | Backup contracts, shared SQL operations, migrations, and Node/Expo SQLite adapters |
| `packages/sync` | Encrypted batch protocol, merge staging, and immutable Drive transport |

Use `@financial-life/domain/<module>`, `@financial-life/data/backups`, and `@financial-life/data/portable/<module>` for portable code. Node database operations use explicit `@financial-life/data/node/<module>` imports. Mobile supplies the `@financial-life/data/expo` adapter. Apps depend on shared packages; shared packages do not import apps.

Run commands from the repository root. `pnpm --filter @financial-life/api start` and `pnpm --filter @financial-life/web build` also work directly. Relative `FINANCIAL_LIFE_DB` paths resolve from the repository root. The UI still loads root `.env` settings and builds into `dist/client`.

The [Android setup guide](docs/android-offline.md) covers the offline app. The [Drive setup guide](docs/drive-sync-setup.md) covers Google Cloud configuration and the separate authorization probe. The cross-client probe is complete. Use the [financial sync setup guide](docs/google-drive-product-setup.md) for manual Sync now, normal-package Android registration, recovery controls, and remaining owner checks.

See [Planned features](docs/planned-features.md) for the feature tracker and questions for future discovery sessions.

## Enter history

Start in **Accounts & instruments**. Give accounts distinct names; create each ETF, bond, stock, certificate or fund once, sharing its ID across accounts. ISIN entries are normalized to uppercase and checked without regard to letter case. Existing histories are never merged automatically. Choose EUR per-unit or percentage-of-nominal quotation before entering dependent records. Tracking dates control report inclusion; empty boundaries are open-ended.

Keep **Asset type** (the instrument's form) separate from **Exposure** (what it invests in). Stocks allow Equity only. Bonds allow Government bonds, Corporate bonds, Mixed, Other or Unspecified. ETFs, funds and certificates allow those plus Equity and Money market. Existing instruments start as Unspecified; new stocks default to Equity. Changing asset type clears an incompatible exposure. These classifications do not assign or calculate taxes.

Optionally choose a **Default broker** for each instrument in **Accounts & instruments**. Selecting that instrument for a new transaction preselects its broker; you can override the account. Existing transactions retain their recorded accounts. Existing instruments start without a default broker; CSV imports can assign one using `default_broker`.

Both tables show the latest cash snapshot or price date. A **Stale** badge marks dates older than the shared cutoff in calendar days, using the browser's local date. Dates exactly at the cutoff are not stale. Missing observations show **No snapshot** or **No price**; accounts that do not hold cash show **Not applicable**.

The badge is hidden when an account's tracking end date is today or earlier, or an instrument has been fully sold or redeemed across all accounts. Remaining quantities use transactions dated today or earlier. Partial sales and repurchased holdings still show stale badges when their prices are old. Observation dates remain visible.

Copy the root `.env.sample` to `.env` and set `VITE_STALE_AFTER_DAYS` (default 7). Use a whole number of days, including zero. Missing, blank or invalid values use 7. Restart development mode after a change; for production, rebuild the UI with `pnpm build`. This setting belongs in the root `.env`, separate from `apps/api/.env`. The active cutoff appears above the tables.

In Transactions, Prices or Cash snapshots:

- Use **Tab / Shift+Tab** between fields. Search accounts/instruments by name, ISIN or ID; arrows move through matches, **Enter** selects, and **Escape** closes the list.
- **Enter** in a row saves it and starts another. Account, instrument ID, action and editable date are retained; focus returns to the date. **Alt+N** starts a new row. **Escape** cancels an unsaved edit.
- Dates use **DD/MM/YYYY**. Decimals accept comma or dot without thousands separators. Fields and navigation pause while a save is pending. Inputs are preserved after errors; select an error to return to its field. In-memory entry, paste, account and instrument drafts survive navigation between views, but unsaved drafts are not durable across a browser refresh.
- Use Edit/Delete for corrections. Deletions require confirmation. Earlier/Later controls reorder transactions within the same account, instrument and date. Changes that make any later disposal oversell are rejected entirely and identify the conflicting transaction.
- Purchase fees are included in weighted-average cost. For percentage quotations, quantity is nominal amount. Optional **Total paid / Total received** is the actual settlement total, already including the fee; it overrides the calculated total.

Saving a new transaction also records its quote as the instrument price on that date when no price exists. This applies to manual entry, pasted batches, and CSV imports. Existing daily prices are preserved; the first saved transaction supplies a missing same-day price. The quote is used directly, without fees or settlement adjustments. Transaction and price save together or neither saves. Editing or deleting a transaction leaves price observations independent; edit prices separately. Cash snapshots remain independent.

For an eligible broker transaction, **Adjust broker cash** optionally creates a linked cash change. The choice starts unchecked. Reports calculate cash from the latest snapshot plus selected changes dated strictly after that snapshot. A snapshot on the transaction date already includes that day's activity. The snapshot itself is never changed. Missing snapshots remain unknown. Pasted and imported transactions do not enable cash adjustments automatically.

In **Investment income**, record separately paid dividends or coupons with their receipt date, account, instrument, net EUR amount, and optional note. Zero amounts and receipts after a sale are allowed. Use **Add income**, **Edit**, or **Delete** to maintain payments. The editor retains its draft when hidden. Saving closes the editor; **Save and add another income** retains payment context. These records do not change holdings or broker cash. Do not record income already included in a trade settlement again.

## Bond calendar

Use **Calendar** to enter shared coupon and final principal repayment schedules for individual bonds. Enter gross EUR per unit or per EUR 100 nominal for each payment. Amounts can remain unknown; zero is a known amount. The agenda starts with the next 12 months and shows in-app payment reminders.

Forecasts use each account's recorded quantity at the reference date, defaulting to the day before payment and capped at today. You can enter a reference date or an account quantity override, including zero. Reference quantities are estimates and do not change holdings.

Use **Review receipt** to select Unconfirmed, Partly received, Received, or Not expected. Received states need existing compatible coupon income or redemption records. Not expected needs a note. Explicitly identify coupons included in a combined redemption; its actual net total counts once without a payment split.

Scheduled gross coupons and principal totals stay separate from actual net receipts. Receipt-status and search filters change visible agenda rows only. Relevant corrections require review. Deleting schedules preserves actual financial records. Schedule CSV import is deferred; income CSV import remains available.

## Monthly review

Open **Review** to inspect one calendar month. The workspace defaults to the previous complete month. Save statement evidence with its balance date, reference, optional issue date, notes, cash, and positions. Incomplete and unidentified positions remain visible. Confirm complete position entry before omissions mean zero, and confirm statement income entry explicitly.

Compare quantities at recorded decimal precision and cash in EUR cents. The workspace shows source dates, missing or outdated prices, cash baselines, monthly income, scheduled bond payments, and older unresolved payments. A separate confirmed action creates or corrects a statement cash snapshot and retains the earlier comparison. Saving evidence alone changes no financial records.

Complete each applicable check, resolving issues or accepting exceptions with reasons. Complete accounts separately, or mark them Not applicable with reasons. Complete the month only after it ends. **Completed with exceptions** stays distinct from **Completed**. Completion records inspection; it does not certify financial accuracy or confirm bond receipts.

Saved progress survives restarts. Completion versions retain checked values, names, dates, source references, and decisions after corrections or source deletion. Relevant changes mark affected checks, accounts, and months **Needs review**. Reconfirm and complete again; earlier versions remain available. Unrelated later activity leaves earlier reviews unchanged. See [F06 implementation](docs/implementation/f06.md).

## Filter and sort tables

Saved records and report tables share a search field and a **Filters** disclosure. Search names or identifiers. Select several values within a filter to match any of them; different filters combine with AND. Date and number ranges include both bounds. Optional values have **Missing** and **Present** filters. Invalid input keeps that field's last valid criterion and shows an explanation.

Select a column heading to cycle through ascending, descending, and default order. **Restore default order** clears a custom sort. Comparisons use exact values before display rounding; missing values stay last in either direction.

Each table has its own **Reset filters** button. It clears search and filters but keeps sorting and other tables unchanged. Choices survive navigation, saves, and report updates during the current visit. A page reload restores defaults. If a corrected record stops matching, the save message explains why it is hidden.

Report table filters change visible rows only. Totals, charts, allocation percentages, and completeness warnings keep using the existing report settings. Transaction Earlier/Later actions are disabled while search, filters, or a custom sort is active; reset filters and restore default order to use them.

These controls apply to saved records and report tables. Import, paste, and automatic-pricing review tables keep their existing review workflow.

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

Reports open on the last 12 months. Select From and To dates and account/asset-type filters, then choose **Update reports** to apply them together. Date shortcuts apply the selected filters immediately: **Last 12 months**, **This month**, **This year**, and **All recorded history**. The last option expands the range from the first matching record through today (or a later recorded date).

The overview and missing-observation warnings stay visible. Six independent sections hold the detailed reports. Asset history starts open; the other sections start closed. Changing filters preserves open sections.

- **Asset history:** end-of-day step lines for total financial assets, investments, and cash across the selected range. Missing values leave gaps.
- **Allocation and concentration:** horizontal bars at the To date, grouped by exposure, asset type, account, or instrument. The same instrument combines across selected accounts. Cash stays separate except in the account view. Mixed and Unspecified exposures remain visible; historical reports use current classifications.
- **Unrealized profit/loss:** signed amounts and remaining purchase cost for instruments still held at the To date. Purchases before the From date are included; fully sold holdings remain in the detailed records.
- **Investment return:** annualized money-weighted return using XIRR, EUR period gain, opening/closing market values, recorded income, and individual cash flows. Overall, instrument, and account results include relevant closed accounts and sold investments.
- **Realized profit/loss:** signed disposal proceeds minus weighted-average purchase cost allocated to sales and redemptions during the period. The cost-based percentage is not annualized. Separate income payments are excluded; settlement totals remain authoritative.
- **Holdings and source observations:** quantities, costs, values, observed or calculated cash, and daily source dates. Tables provide the report values alongside charts.

Allocation percentages require a complete selection, no negative balances, and a positive total. Otherwise reports show signed EUR amounts and identify partial values. Missing cash prevents the combined total but does not prevent profit/loss on fully priced investments.

Reports use transactions and observations on or before each date, carried forward with their source dates. Missing prices or cash make the combined valuation **incomplete**: the known subtotal is separate, chart points have gaps, and full wealth comparisons are unavailable. Explicit zero balances and zero holdings are known values. For a broker that never holds cash, edit it in **Accounts & instruments** and turn off **This account holds cash**. Its investments remain included, while its cash is excluded without a missing-snapshot warning. Existing snapshots are retained and become reportable again if the setting is enabled. Existing and newly imported accounts hold cash by default. Older observations retain their visible dates; completeness does not measure observation age.

Unrealized profit/loss is recorded value minus remaining purchase cost, before sale fees and taxes. Period wealth change includes new savings and is **not investment return**. A zero starting value has no percentage change.

Investment return opens at the end of the day before From and closes at the end of To. Trades and separately recorded income include both period dates. Purchases are negative investment flows; sales, redemptions, and income supply signed receipts. Aggregate XIRR uses combined cash flows, rather than averaging rates. Cash balances and the cash adjustment choice do not affect investment return.

Missing required boundary prices make full return and gain unavailable. Zero holdings need no price. Older prices can carry forward with source dates and age warnings; future prices are excluded. Short cash-flow spans carry an annualization warning. XIRR shows **Not available** when signs, elapsed time, numerical stability, or a unique solution cannot be established. Known monetary amounts remain visible.

Return results depend on recorded trades, income, and prices. Unsupported transfers and missing income can make history incomplete. Recorded income of zero does not establish that no income was earned. The app does not infer or split embedded settlement components. Time-weighted return and new transfer or opening-position entry types remain outside this version. See [F03 implementation](docs/implementation/f03.md) for calculation limits.

## Plan a contribution

Open **Planning**. Select the accounts to include and save target percentages for the seven exposure categories. Targets must total exactly 100%, with up to two decimal places. New accounts stay excluded until you select and save them. Fields and navigation pause while targets are saving.

Enter a valuation date up to today and the net EUR contribution after reserving fees, then select **Update plan**. The planner compares invested holdings with your targets and proposes purchase budgets by category. It excludes cash balances and counts the contribution once. Missing prices block budgets; older prices retain source dates and age warnings. A zero contribution compares the current allocation without purchases.

Targets and account selection persist. Simulation dates and amounts remain temporary. Simulations create no trades, income, or cash changes. Choose instruments and quantities separately, then enter actual trades in Transactions. See [F04 implementation evidence](docs/implementation/f04.md).

## Backup and restore

Open **Settings → Backup and restore** to download a dated, validated JSON backup. Files contain unencrypted personal financial data. Keep them private. They contain every retained financial record, saved allocation scope, bond confirmation, review version, and durable import/provider result. Credentials and deployment settings stay local.

Select a file and preview the complete replacement. Review current and incoming counts, incomplete-data warnings and configuration differences. Confirm replacement explicitly. A valid empty backup removes the current dataset after the same warning and confirmation. One validated local recovery copy retains the previous dataset across restarts. **Restore recovery copy** uses the same workflow.

Replacement is atomic. Changed destination data requires a fresh preview. Old forms and previews are cleared across tabs. Check the durable operation result after a lost response. Retry the same replacement with its original operation ID; after reopening, select the same original file to enable retry. Download messages confirm preparation and transfer start, without claiming a file was saved to disk.

Only backup format 1 is supported; application versions can differ. Unsupported or invalid content fails without omission or repair. Upload requests support up to 64 MiB. Downloads exclude local recovery copies and restore-operation state. See [F07 implementation](docs/implementation/f07.md).

## Verify

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Node tests cover decimal financial histories, input normalization, migrations/reopening, HTTP validation, corrections, atomic batches and report completeness. Browser checks use a separate temporary SQLite database and the production build. Playwright needs loopback/browser access; when using a nondefault `PLAYWRIGHT_BROWSERS_PATH`, set it for installation and test execution alike.

F01–F07 implementation evidence is recorded in `docs/implementation/`. Verification passed 227 Node/API tests and type checking after the UTC month-boundary restore correction. Feature verification also passed the production build and all 94 Chromium workflows. The suite covers financial histories, all feature workflows, process interruption, recovery, and desktop/mobile rendering. See [F07 verification](docs/implementation/f07.md).

F01–F07 are implemented. FX, tax calculations, PDF reports, time-weighted return, transfer/opening-position entry, automatic issuer schedules, bond schedule CSV import, statement-file extraction, external notifications, encrypted/scheduled/cloud backups, merging, selective restore, and recovery archives remain deferred. The server computes reports from source records on request; no background jobs or persistent derived-data caches are required. A report request loads source records once and advances holdings and observations in date order.

The final independent review identified delayed-save draft/duplicate risks, stale pasted-source review, and repeated work in long-range reports. All four findings were fixed with regression checks. The report fixture with eight holdings, 20,000 observations and 366 output dates completed in approximately 21 ms on the verified local runtime.

Follow-up regression checks cover case-insensitive ISIN conflicts, preservation and saving of metadata edits across navigation, and consistent application of cash report filters.

## CSV imports

The Import screen documents every column and provides a downloadable template for accounts, instruments, cash snapshots, transactions, investment income, and prices. Each file may contain at most 300 data rows. Import accounts and instruments first, then transactions, investment income, cash snapshots, and prices; transaction imports supply missing prices on their dates; reports may remain incomplete until cash snapshots are added. Use ISO dates and dot-decimal numbers, and declare EUR or leave currency blank.

Import previews never overwrite existing records. Identical identified records are skipped; conflicts must be corrected in the app or the source file. Transaction references are optional, case-sensitive, and unique within an account. Stable references make recurring imports predictable; without them, financial matches require an explicit keep-or-skip decision. A skipped duplicate does not acquire a reference. If a save response is lost, use Retry save: it repeats the same import identity, so a committed import is not inserted again. If data changes after preview, preview it again before saving.

Income CSV files use `date,account,instrument,payment_type,amount,note,currency`. Payment type is `dividend` or `coupon`; amount is the nonnegative net EUR receipt, including zero. Note and currency are optional. Matching payments require an explicit Keep or Skip decision. Keep preserves legitimate identical receipts. Income imports use the same atomic save and safe retry workflow and do not change cash.

Instrument CSV files accept an optional `exposure` column: `unspecified`, `equity`, `government-bonds`, `corporate-bonds`, `money-market`, `mixed` or `other`, constrained by `asset_type`. Omit it or leave it blank to preserve an existing instrument's classification; new instruments default to `unspecified` (`equity` for stocks). Conflicting classifications require an explicit edit in Accounts & instruments.

Instrument CSV files also accept an optional `default_broker` column containing an existing broker account's unambiguous name or internal ID. Names match without regard to letter case; bank accounts are rejected. Omit it or leave it blank to preserve an existing assignment or leave a new instrument unassigned. The preview shows the resolved broker name. A different broker on an existing instrument is a conflict and requires an explicit edit in Accounts & instruments.


## EODHD price imports

Copy `apps/api/.env.sample` to `apps/api/.env`, then set `EODHD_API_KEY` before starting the app. The server loads this file at startup. If it does not exist, the server uses the legacy `server/.env` file when present; values already set in the process environment take precedence. Restart the server after editing the file. Configure an instrument’s optional Market, EODHD ticker and EODHD exchange, then confirm that its quotation convention matches the provider listing. Market is descriptive and does not select an exchange. The app checks the listing currency is EUR; it does not convert currencies or quote units. Access to listings and history depends on your EODHD subscription. Each uncached lookup can use one listing-metadata call and one historical-price call; multiple instruments sharing a listing reuse the same lookup within a fetch.

On Fetch prices, select a date and instruments, fetch their exact-date daily closing prices, and review results before saving. Weekends, market holidays and closes not yet published return no price. Existing different observations require explicit replacement; failed rows do not prevent saving successful rows.

`EODHD_MIN_PRICE_DATE_GAP_DAYS` sets the minimum calendar-day distance between the requested date and the last successfully fetched price date for an instrument (default 7). For example, after a successful November 20 fetch, November 14–26 are blocked, and November 13 and 27 are allowed. Waiting does not change these dates. The exact retained result can be reviewed again without another request; a failed request can be retried. Enter other prices manually. Changing the ticker, exchange or quotation convention clears the confirmation and retained result.

## Offline Android companion

The Expo companion in `apps/mobile` stores financial records in local SQLite. It reads and edits offline, imports and exports complete JSON backups, and fetches EODHD quotes directly with a separate device-local credential.

Run `pnpm mobile:start` for development or `pnpm mobile:apk` for a signed ARM64 APK. The APK contains its JavaScript and needs no desktop server. See [build, installation, verification and Pixel checks](docs/android-offline.md). Open **Settings → Google Drive sync** for encrypted, owner-triggered synchronization with desktop. See [sync verification and delivery](docs/superpowers/reports/2026-11-30-drive-product.md).
