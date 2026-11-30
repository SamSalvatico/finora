# Signal direction contract

Mode: Operate. Code-led implementation of the direction and studies approved by the user on 2026-11-30.

Reference: [selected brief](mocks/decision/SIGNAL-BRIEF.md), [desktop study](mocks/decision/signal.html), [native overview study](mocks/decision/signal-mobile.html), and [native editor study](mocks/decision/signal-editor.html).

## THESIS

Make financial records easy to find, compare, and correct. Keep financial facts and existing capabilities while replacing the previous visual system.

## OWN-WORLD

Graphite navigation, yellow task markers, white working surfaces, and deliberate rounded geometry form Signal. Use the approved palette, platform sans-serif type, and tabular figures. Panels use approximately 16px web or 16dp native corners. Controls use approximately 10px or 10dp corners. Warning and error states stay distinct from brand yellow.

## STORY

On desktop, find a transaction through search, filters, or sorting. Open its side editor while keeping the table context. Save or cancel and return to the record. Keep paste entry, deletion, same-day ordering, and additional record details available.

On native mobile, inspect tracked assets, investment and cash values, holdings, source dates, and cash by account. Open Records to add or correct a transaction. Search for an instrument or account, expand optional details as needed, and save with the keyboard open.

## FIRST VIEWPORT

Desktop shows navigation grouped into Portfolio, Records, and Data, the Transactions heading, and the shaped saved-record workspace. Yellow identifies the active destination and work area. Dates, accounts, and financial values remain readable. Narrow web screens use Menu navigation and labelled transaction record cards with sorting controls.

Native Overview leads with the valuation-date control, tracked financial assets, and the investment/cash breakdown. Holdings and cash by account follow. Keep the labelled Overview, Records, Prices, and Transfer tabs. Preserve Sync access. The native transaction editor keeps its primary Save action outside the scrolling fields and above the keyboard.

## FORM

Use standard semantic web controls and React Native Paper controls with native modal selection. Keep keyboard focus visible, respect safe areas, support dark mode and text scaling, and use restrained motion with reduced-motion support on web. Financial calculations and stored values remain unchanged. Preserve independent cash snapshots, valuation completeness, observation dates, and the distinction between wealth change and investment return.
