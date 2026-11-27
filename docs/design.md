---
name: Financial Life
description: A calm, precise workspace for personal financial history
colors:
  primary: "#235e63"
  primary-hover: "#17484d"
  ink: "#26383d"
  muted: "#53676c"
  canvas: "#f5f6f4"
  surface: "#ffffff"
  border: "#d5ddde"
  navigation: "#edf1ef"
  navigation-selected: "#dbe7e3"
  error: "#9f3026"
  error-background: "#fff0ed"
  warning: "#755313"
  warning-background: "#f5ecd9"
  success: "#24623e"
  focus: "#317c87"
typography:
  headline:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "1.8rem"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "1.2rem"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    lineHeight: 1.5
  label:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "0.83rem"
    fontWeight: 600
rounded:
  input: "4px"
  control: "5px"
spacing:
  compact: "0.5rem"
  standard: "1rem"
  section: "2rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.8rem"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.surface}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.8rem"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.input}"
    padding: "0.55rem 0.6rem"
---

# Design System: Financial Life

## Overview

**Creative North Star: "The Calm Ledger"**

A calm, precise financial workspace makes detailed history easy to scan and correct. Controls are restrained and functional; typography, spacing, and state cues support the task without competing with financial data.

**Key Characteristics:**

- Muted teal actions against light neutral surfaces.
- Mostly flat, bordered working areas with shadows reserved for floating elements.
- Keyboard-visible focus and clear error, warning, and success states.
- Tables and forms that remain usable at narrow widths.

## Colors

Muted teal identifies primary actions, links, and selected navigation. Dark ink carries ordinary text; a pale neutral canvas, white surfaces, and subtle borders separate working areas. Muted text supports labels and secondary details.

Error red and its pale background identify invalid inputs and error summaries. Warm warning colors distinguish notices and duplicate review; green identifies successful or complete states. The focus color marks keyboard focus independently of validation state.

## Typography

The system sans-serif stack is used throughout. Headings use 650 weight, 1.2 line-height, and -0.02em tracking: the main heading is 1.8rem, section headings are 1.2rem, and smaller headings are 1rem. Body text uses 1.5 line-height; paragraphs are limited to 76ch. Form labels use 0.83rem at 600 weight, and table headers use 0.75rem at 650 weight. Tables and financial values use tabular numerals for alignment.

## Layout

The desktop shell pairs a 210px navigation rail with a flexible main area, limited to 1800px. Main content uses 2rem 2.2rem 4rem padding; the two-column metadata forms use a 3rem gap. At 850px and below, navigation becomes a wrapping horizontal row, metadata forms stack, and main padding becomes 1.5rem 1rem 3rem. Wide tables scroll horizontally instead of compressing their contents.

## Elevation & Depth

Working surfaces are flat and separated with background tone and 1px borders. Floating picker lists use `0 8px 24px #18393c26`; chart tooltips use `0 4px 16px #18393c26`. These shadows distinguish overlays, not ordinary panels.

## Shapes

Controls use small, practical corners: 5px for buttons and picker lists, 4px for fields. Entry panels and tables are rectangular with subtle borders and row dividers. Avoid introducing rounded card treatments that change this established shape language.

## Components

### Buttons

Buttons use 0.5rem 0.8rem padding and a 1.3 line-height. Primary actions use muted teal with white text and a darker hover state; secondary actions use white with a visible border. Disabled buttons use 0.55 opacity. Background-color transitions last 0.15s with ease-out only when reduced motion is not requested.

### Inputs and fields

Fields use a white background, a 1px border, 4px corners, and 0.55rem 0.6rem padding. Invalid fields use the error border and a light error background. Keyboard focus uses a 3px focus-colored outline with a 3px offset on buttons, inputs, selects, textareas, links, and summaries.

### Navigation

The desktop rail uses a pale neutral background. Navigation actions span its width and align left; the selected item uses a tinted background, darker teal text, and 650 weight. On narrow screens the items wrap above the main content, and the rail's explanatory label and note are hidden.

### Tables and entry panels

Tables use white backgrounds, lightly tinted headers, 1px row dividers, and compact padding. Numeric cells align right and use tabular numerals. Spreadsheet-style entry panels keep fields in a horizontal table with scrolling where necessary; error summaries use a pale error surface and readable text.

## Do's and Don'ts

### Do:

- **Do** preserve visible keyboard focus and semantic labels.
- **Do** keep financial figures and state messages easy to scan.
- **Do** retain horizontal scrolling for wide tables on narrow screens.

### Don't:

- **Don't** use shadows on ordinary flat working panels.
- **Don't** remove the distinction between incomplete, warning, error, and success states.
- **Don't** rely on motion when reduced motion is requested.

---

# Personal financial tracker design

Status: consolidated design for user review. Product implementation has not started.

## Purpose and success criteria

A single person can enter and correct their complete available financial history, see what they owned at a selected date, estimate unrealized investment profit/loss, and follow the value of their tracked financial assets over time. The app runs locally in a browser. Fast repeated keyboard entry is a core requirement.

Success means entering a statement's transactions without reaching for the mouse, retaining the selected asset between rows, pasting a batch without partial saves, and obtaining reproducible historical totals after corrections.

## Scope

Track ETFs, bonds, certificates, funds, and cash across bank and broker accounts. All financial amounts are EUR. Reject explicitly non-EUR data; FX conversion is deferred.

Record individual historical purchases and disposals rather than opening positions today. Derive holdings from those transactions. Record bank and broker cash separately as dated balance snapshots; transactions do not automatically change cash.

Show unrealized profit/loss before sale fees and taxes. Dividends and coupons are reflected through cash snapshots, without a separate income ledger. Wealth change includes new savings and is not an investment-return measure.

Deferred by agreement: automatic pricing, broker imports and connections, FX, tax simulation, contribution/return attribution, a separate income ledger, dedicated PDF reports, automatic backups, and explicit backup/restore actions. Property, debts, pensions, physical valuables, transfers, splits, and mergers are outside this version. Ordinary local persistence is required.

## Architecture

Use TypeScript throughout, React with Vite for the browser UI, Fastify for the backend, and SQLite for durable local storage. Use plain SQL with prepared statements, better-sqlite3 for SQLite access, decimal.js for financial arithmetic, and Recharts for charts.

Keep one application repository with a single package manifest and small server, client, and shared-type directories. Fastify owns validation, writes, and calculations. The browser renders results and manages entry drafts. Financial rules live in a small calculation module that can be checked independently of HTTP and UI.

Fastify serves the built UI and JSON API from the same origin and binds to loopback. Development uses Vite with an API proxy. Provide one command for development and one command to run the built app. Keep the SQLite file in a documented data directory outside build output and source control.

Use Fastify's JSON Schema validation, prepared SQL, foreign keys, and database transactions. Validate local Host/Origin expectations for writes and accept JSON mutations. Keep database work out of asynchronous schema validators. Financial record values are decimal strings in API payloads and SQLite, not floating-point money columns.

Compute holdings and reports on request from stored records. Persist the source records; derived holdings and report results do not need their own tables or caches. A schema version and incremental SQL migrations preserve existing records when the app evolves.

The chosen local-server architecture avoids browser-profile-dependent primary storage. A browser-only app and a packaged desktop app were considered; the former changes data management, and the latter adds packaging beyond the current need.

## Data model

Five domain tables are sufficient:

| Table | Main data and rules |
| --- | --- |
| accounts | ID, unique entry name, bank/broker institution label, bank/broker kind, optional tracking start/end dates. Tracking dates define report inclusion; absent boundaries are open-ended. |
| instruments | ID, name, optional unique ISIN, asset type, quotation convention: per-unit or percentage of nominal. One instrument is shared across accounts. |
| transactions | ID, account ID, instrument ID, date, within-day order, buy/sell/redemption action, positive quantity or nominal amount, quote, one fee, optional actual settlement total, optional note. |
| prices | Instrument ID, observation date, quote. One observation per instrument/date, shared across accounts. |
| cash_snapshots | Account ID, date, cash balance. One snapshot per account/date. Zero is a valid explicitly recorded balance. |

Instrument IDs, rather than asset-name strings, identify transaction and price relationships. The UI searches by name or ISIN and disambiguates matching names. Entry/paste must explicitly resolve an unknown account or instrument; it must not silently create one.

Create or edit accounts and instruments in small keyboard-accessible forms. Prevent deleting referenced metadata until dependent records have been explicitly handled. A quotation convention cannot be changed while records depend on it, since it changes the meaning of stored quantities and prices.

Transaction order is by date and explicit within-day order for each account/instrument holding. Entry and paste order initially establish this sequence. Allow keyboard-accessible reordering when correcting same-day history. Reports show end-of-day positions. The ID is a stable tie-breaker, not a substitute for explicit order.

## Financial rules

For a per-unit purchase, calculated total paid is quantity multiplied by unit purchase price, plus the purchase fee. Example: 10 units at EUR 5 plus EUR 7 fee gives EUR 57 total cost and EUR 5.70 average cost per unit.

For percentage-quoted instruments, quantity means nominal amount. Quoted value is nominal amount multiplied by the quote divided by 100. EUR 10,000 nominal at 98.5 gives EUR 9,850 quoted value. Purchase fees are added to calculated purchase cost.

When the calculated amount does not equal actual settlement, allow an explicitly entered actual total: labelled Total paid for purchases and Total received for disposals. This total is authoritative, includes the recorded fee, and must not have that fee applied twice. Preserve the quote and fee as entered details, and show that the actual total overrides the calculated one. This supports manually recording bond settlements and redemptions without calculating accrued interest or taxes.

Allocate purchase cost using a weighted average separately for each instrument/account. A purchase increases quantity and remaining cost by its quantity and total paid. A partial disposal removes quantity and cost at the existing average, irrespective of its proceeds. A complete disposal sets both quantity and remaining cost to zero. A later purchase starts a new holding cost. Reject any event sequence that makes quantity negative.

At a selected date, holding value uses the latest eligible price observation and remaining quantity. Unrealized profit/loss equals holding value minus remaining purchase cost. It excludes sale fees, taxes, coupons, and dividends. Cost and price are separate: recording a purchase does not silently create a market-price observation.

Use decimal arithmetic with 40 significant digits and half-up rounding. Preserve input precision and avoid rounding intermediate cost allocations to cents. Display EUR totals to two decimal places; display quantities and unit/percentage prices with their relevant fractional precision. Convert to JavaScript numbers only at the chart-rendering boundary, after calculating report values. Show an unavailable percentage when a comparison's starting value is zero.

## Historical valuation and completeness

For each report date, use only transactions and observations dated on or before that date. Carry the latest eligible price and cash snapshot forward until replaced, retaining their source dates. Do not interpolate, use future observations, or substitute zero for an unknown value.

An account is included within its tracking date boundaries. Before its first eligible cash snapshot, its cash balance is unknown. A holding with no eligible price has unknown value; a zero holding has zero investment value without needing a price. Missing or out-of-date observations must remain visible in the report.

When any included component is unknown, label the combined valuation incomplete. A known subtotal may be shown separately but must not be presented as the full total. Render chart gaps rather than zero-valued points for incomplete totals. Do not calculate a full-wealth period change from incomplete endpoints.

For complete dates, chart values are end-of-day step values, reflecting carried-forward observations. Tooltips and the supporting date table expose observation dates and incompleteness. Account and asset-type filters must preserve the distinction between investment and cash components; cash is a separate report category.

A manual cash snapshot can be older than a purchase or sale. The report shows that date explicitly, because independently entered cash and holdings need not represent a simultaneous reconciliation.

## Entry workflow

Provide spreadsheet-style entry views for investment transactions, prices, and cash snapshots. Start with ordinary table inputs and focused keyboard behavior; use semantic labels, visible focus, and keyboard-accessible search controls.

- Tab and Shift+Tab move forward and backward through fields.
- Enter saves a valid row and starts the next row. In an open search list, Enter selects the highlighted match first; it does not accidentally submit the row.
- Retain the account, selected instrument ID, and transaction action in the next transaction row. Retain the date as a visible editable default, placing focus there so historical dates can be entered immediately.
- Changing the instrument with the keyboard replaces the ID; keeping the previous instrument needs no copying, searching, or mouse interaction.
- Escape closes an open picker or cancels an unsaved edit. A visible shortcut can return focus to a new row.
- Keep input values and focus the first erroneous field after validation failure. Keep the row intact after a server failure. Prevent double submission while a save is in progress.
- Allow existing records to be edited and deleted with keyboard-accessible actions. Confirm destructive deletions and explain dependent conflicts.

Dates use DD/MM/YYYY in entry; paste also accepts YYYY-MM-DD. Validate real calendar dates and store ISO dates without timezone conversion. Accept comma or dot decimals without thousands separators; reject mixed or otherwise invalid numeric syntax. The preview shows normalized values before saving a pasted batch.

Fixed paste columns are:

| View | Columns in order |
| --- | --- |
| Transactions | Date, Account, Instrument, Action, Quantity or nominal amount, Quote, Fee, Actual total, Note |
| Prices | Date, Instrument, Quote |
| Cash | Date, Account, Balance |

The final optional transaction columns may be blank. Blank account/instrument cells inherit the selected entry context or the preceding resolved row, with the resolved values visible in preview. A filled cell must resolve by an existing ID, ISIN, or unambiguous name; an ambiguous name requires selection.

Paste tab-separated rows into a draft preview. Validate all rows, entity mappings, dates, values, and resulting holding histories. Highlight potential duplicate transactions both within the batch and against existing records; require explicit acknowledgement to retain a legitimate duplicate. Price/snapshot date collisions require an explicit edit instead of an implicit overwrite.

Save a validated batch in one SQLite transaction. Revalidate against current stored data at save time. If any row fails, save none and return row-specific errors while preserving the draft. Manual single-row saves use the same financial validation rules. Repeated entry of the same instrument is still quick without using paste.

## Corrections and deletions

After a transaction mutation, replay the affected holding history, including later records, before committing. If a later sale would exceed available quantity, reject the entire mutation and identify that transaction. Updating within-day order follows the same rule.

After any successful mutation, request fresh derived report results. Historical edits change affected past reports and later cost calculations. Price and cash corrections update historical valuations from their dates onward. Deleting a real purchase is not the way to record a sale. There is no version-history subsystem.

## Reports

1. Holdings at a selected date: account, instrument, quantity or nominal amount, remaining purchase cost, recorded value, unrealized profit/loss, and price date. Totals include explicit completeness status.
2. Financial assets over time: investments plus cash, with date-range, account, and asset-type filters. Provide the underlying values in a table as well as a chart.
3. Period comparison: starting value, ending value, absolute EUR change, and percentage wealth change. Clearly label that this includes new savings; disable percentage change for a zero starting value and full comparisons for incomplete endpoints.

## Validation and verification

Use Node's test runner for calculation checks and Fastify.inject for API checks against a temporary SQLite database. Cover the rules with a small connected financial-history fixture, rather than testing only implementation details:

- Buy 10 units at EUR 5 plus EUR 7 fee: total cost EUR 57. Buy 10 more at EUR 7 plus EUR 3 fee: total cost EUR 130 for 20 units. Sell 5: 15 remain with EUR 97.50 cost. At a EUR 8 observation, value is EUR 120 and unrealized profit is EUR 22.50.
- Reordering same-day buy/sell/buy events changes the remaining average correctly; a rejected historical edit leaves the database unchanged.
- A full disposal resets cost to zero, and a subsequent purchase starts a fresh average. The same instrument in another account has independent cost.
- Percentage quotes, actual settlement overrides, fractional quantities, decimal normalization, and zero starting values behave explicitly.
- Reports never use future prices. Missing cash/prices produce incompleteness; explicit zero balances and zero holdings do not.
- A pasted batch with one invalid row saves nothing. Duplicate acknowledgement and date collisions behave as specified.
- Closing and reopening the application retains records.

Use a focused browser check for entering consecutive transactions with only the keyboard, retaining asset ID, changing an asset through search, pasting a batch, correcting an error, and saving without double submission. Run type checking, the application build, and the relevant checks before declaring implementation complete.

## Dependency policy and references

Choose the latest stable releases compatible with the selected Node runtime and with each other, excluding prereleases. Resolve exact versions into a committed lockfile when implementation begins, and recheck then if the registry has changed. Registry and engine checks alone do not establish install/build compatibility; native SQLite loading and the built app must also be exercised.

See [dependency baseline](dependencies.md) for versions checked during this interview. No product dependencies have been installed as part of the design work.

Primary references: [Fastify validation](https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/), [Fastify static plugin compatibility](https://github.com/fastify/fastify-static#compatibility), [SQLite local-application fit](https://sqlite.org/whentouse.html), [React with a build tool](https://react.dev/learn/build-a-react-app-from-scratch), [better-sqlite3](https://github.com/WiseLibs/better-sqlite3), [decimal.js arithmetic](https://mikemcl.github.io/decimal.js/), and [Recharts installation](https://github.com/recharts/recharts#installation).

## Review state

The user has agreed the scope, cost method, EUR-only boundary, local React/Vite/Fastify/SQLite architecture, keyboard-first entry with repeated asset IDs, batch validation, and same-day order. The concrete schema, paste columns, settlement override semantics, report completeness behavior, and verification approach above consolidate those decisions for final review. Implementation is a separate next step after shared understanding is confirmed.
