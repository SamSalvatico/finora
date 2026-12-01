# Mobile Overview

Status: design confirmed by the user, implemented, and verified on the Android emulator.
Date: 2026-12-01.

## Confirmed decisions

- Show the total tracked financial assets first, allocation second, then other useful charts.
- Keep the existing scope: investment holdings plus cash. Exclude property, debts, pensions, and physical valuables.
- Reduce the long lists that provide little value on Overview.
- Show allocation as a donut grouped by economic exposure. Show each group's EUR value and percentage in text.
- Show tracked assets over time, with investments and cash shown separately. This chart describes changes in assets, not investment return.
- Keep unrealized profit/loss as a compact figure.
- Move the complete holdings and cash lists to a Portfolio details screen within Overview. Do not add a bottom tab.
- Default history to three months. Offer 1M, 3M, 6M, 1Y, and All controls.
- End history at the selected valuation date. Use that same date for the total, allocation, and Portfolio details.
- Open Portfolio details filtered to the selected exposure when the user taps a donut slice or its text label.
- Show the selected date and exact amounts when the user taps or drags across the history chart.
- When valuation is incomplete, show the known subtotal and a compact notice with a Review missing data action. Keep the full missing-item list in details.
- Explain why allocation percentages are unavailable. Show gaps in history wherever a total cannot be calculated.

Use **tracked financial assets** as defined in [the glossary](../../GLOSSARY.md). No glossary change is needed for this scope.

## Baseline evidence

- Before this redesign, [Overview](../../apps/mobile/src/screens/Overview.tsx) showed every holding and cash account before allocation. Holding details expanded in place.
- [Allocation groups](../../packages/domain/src/allocation.ts) supports exposure, asset type, account, and instrument. Each grouping includes cash.
- Allocation percentages require complete values, a positive total, and no negative components.
- [Historical reports](../../packages/data/src/portable/reports.ts) can provide total, investment, and cash values over time.
- Changes in tracked assets are distinct from investment return. Deposits and withdrawals can affect total assets.
- The saved Android capture at `.impeccable/review/signal-android-overview.png` shows the large valuation surface and detailed holding cards. It contains an incomplete valuation. It is historical evidence, not a new verification of the running app.

## Design constraints to carry forward

- Preserve exact values, valuation completeness, observation dates, and unrealized profit/loss access.
- Never show an unknown value as zero or partial allocation as a complete portfolio.
- Follow the current Signal design in [DESIGN.md](../../DESIGN.md). The older `apps/mobile/src/surface.md` still describes Calm Ledger and conflicts with that design.
- Keep Android controls, accessible labels, font scaling, and text alternatives for charts.

## Design brief

### Job and outcome

Help the person using the Android companion understand the size, composition, and history of tracked financial assets. The screen serves quick financial review. Success means the user can see the total and allocation without scrolling through individual holdings or accounts.

### Screen sequence

1. Valuation date and total tracked financial assets, with investment and cash amounts.
2. Economic exposure donut and a compact text legend with exact values and percentages.
3. Assets over time, with investments and cash shown separately. Default to 3M; offer 1M, 3M, 6M, 1Y, and All.
4. Compact unrealized profit/loss figure.
5. Access to Portfolio details, where the complete lists and observation dates remain available.

Place the compact incomplete-valuation notice beside the total when needed. The notice opens the missing-data section in Portfolio details. From there, provide access to the relevant record or price task.

### Interaction

- A slice or its matching text label opens Portfolio details with an exposure filter.
- A separate Portfolio details control opens the complete holdings and cash lists.
- Details preserve exact values, quantities, costs, unrealized profit/loss, and observation dates. The user can clear the exposure filter.
- Android Back returns to Overview with the selected valuation date and history period retained.
- Selecting a point in history reveals its date and exact amounts. This inspection does not change the valuation date.
- The history controls change only the displayed time range.

### Confirmed presentation

- Keep the current Signal design and Material controls. Reduce the height of the summary so allocation becomes easier to reach.
- Use a line chart for history, with labelled total, investment, and cash series. Do not label changes in these values as investment return.
- Keep exposure colors consistent between the donut, labels, and filtered details. Text labels and values provide an alternative to color and small chart targets.
- Use a compact legend. Do not add an instrument or account list preview to Overview.
- Show a useful empty state when no assets are tracked. For a zero total or negative components, show exact grouped values and explain why a donut is unavailable.
- Show available history without inventing earlier values. Do not connect a total line across unknown values or show unknown amounts as zero.
- Preserve readable layout with large Android text. Chart gestures must not be the only way to access exact values.

### Scope and validation

The change covers native Overview and its Portfolio details screen. It does not change financial calculations, add investment return measurement, or alter the web app. Additional charts need a clear question before they enter the scope.

Before implementation is called complete, verify populated, empty, incomplete, zero-total, and negative-component states. Check chart values against the existing reports. Check filtered navigation, Android Back, date and period retention, light and dark themes, and large text on Android. Use native screenshots for visual review.

## Design confirmation

The user confirmed the complete brief, including its presentation defaults, on 2026-12-01. The design interview is complete. This confirmation covers design only. These reversible screen decisions do not currently require an ADR.

The user then requested implementation. See the [verification results and screenshots](../android-verification/overview-charts/review.md).
