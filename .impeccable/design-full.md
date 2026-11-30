---
name: "Financial Life"
description: "A calm, precise workspace for personal financial history"
colors:
  primary: "#235e63"
  primary-hover: "#17484d"
  ink: "#26383d"
  muted: "#53676c"
  canvas: "#f5f6f4"
  surface: "#fff"
  surface-subtle: "#edf1ef"
  border: "#d5ddde"
  control-border: "#9fb0b3"
  border-hover: "#759599"
  hover: "#eaf0ef"
  active: "#dce8e6"
  selected: "#dbe7e3"
  selected-ink: "#164c51"
  text-selection: "#c7e2df"
  focus: "#317c87"
  success: "#24623e"
  error: "#9f3026"
  error-background: "#fff0ed"
  invalid-background: "#fff6f4"
  warning: "#755313"
  warning-background: "#f5ecd9"
typography:
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "1.8rem"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "1.2rem"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "0.83rem"
    fontWeight: 600
    lineHeight: 1.5
  small:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "0.88rem"
    fontWeight: 400
    lineHeight: 1.5
  caption:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "0.78rem"
    fontWeight: 400
    lineHeight: 1.5
  figure:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "1.35rem"
    fontWeight: 600
    lineHeight: 1.5
rounded:
  input: "4px"
  control: "5px"
spacing:
  "1": "0.25rem"
  "2": "0.5rem"
  "3": "0.75rem"
  "4": "1rem"
  "5": "1.5rem"
  "6": "2rem"
  "7": "3rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.8rem"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.surface}"
  button-primary-active:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.surface}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.8rem"
  button-secondary-hover:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.ink}"
  button-secondary-active:
    backgroundColor: "{colors.active}"
    textColor: "{colors.ink}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.small}"
    rounded: "{rounded.input}"
    padding: "0.55rem 0.6rem"
  navigation-selected:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.selected-ink}"
---

# Design System: Financial Life

## Overview

**Creative North Star: "The Calm Ledger"**

A calm, precise financial workspace makes recorded history easy to scan and correct. Muted teal, flat bordered surfaces, system typography, and compact controls support repeated financial tasks.

**Key Characteristics:**

- Muted teal actions and neutral working surfaces.
- Flat panels; shadows only for floating pickers and tooltips.
- Tabular financial figures and visible source dates.
- Named form groups, keyboard disclosures, and clear recovery actions.

This is the current visual reference. The CSS tokens in `client/styles.css` implement the frontmatter values. `.impeccable/design.json` carries previews and metadata.
The [initial product specification](docs/design.md) is preserved as history. Its pre-implementation status and deferred features are not current guidance.

## Colors

Muted teal marks actions and links. Ink and muted text establish hierarchy. White and pale neutral surfaces separate tasks without decoration.

Use the control border for fields and secondary actions. Use the shared hover, active, selected, and selected-ink roles for interactions. Text selection and focus have dedicated colors.

Error red identifies failed actions and invalid fields. Warm warning colors identify incomplete valuations, duplicate review, and changed data. Green indicates a successful write.
A complete valuation uses neutral text: it confirms the required observations exist, without making a claim about their age.

## Typography

Use the system sans-serif stack in the frontmatter. Headline and title roles use heading weight and tight tracking. Body copy keeps a readable measure.
Labels use label weight; control values use regular weight and the small role. Caption text supports table headers, source identifiers, and secondary notes.
Financial figures use tabular numerals. Align numeric table cells to the right. The figure role is reserved for report totals.

## Layout

The existing desktop shell uses a 210px navigation rail and a flexible main area, capped at 1800px.
Use the seven spacing steps for repeated gaps and section separation; keep control padding compact.
Each record table has an Add action and a collapsible editor. Editors start closed for existing records and open for empty lists. Metadata forms retain named groups and a 500px width cap. Short date fields use an 11.25rem maximum width.

Collapsing an editor preserves its draft. Save and Cancel return focus and scroll position to the table action. Save and add another keeps the editor open.

The existing 850px breakpoint and its layout rules remain unchanged. Wide ledger tables retain horizontal scrolling.
Phone entry, table affordances, and a separate phone design pass are deferred.

## Elevation & Depth

Working surfaces are flat with full borders. Shadows distinguish floating pickers and chart tooltips only.
Exact shadow values and the reduced-motion-aware control transition live in the sidecar and CSS tokens.

## Shapes

Use the input radius for fields and the control radius for buttons and pickers. Tables and working panels remain rectangular.
Form groups use headings and spacing without nested cards.

## Components

### Fields and actions

Use one compact label pattern for metadata, reports, import, and pricing. Place help below its field or group; connect it with `aria-describedby` when it guides input.
Use a shared inline checkbox pattern with a fixed-size checkbox and a wrapping label. Keep values at regular weight.
Use one teal action for the current step. Template downloads, configuration routes, selection changes, and cancellation use secondary actions.

### Disclosures and identifiers

Instrument setup groups identity, broker defaults, classification, and quotation. Optional EODHD settings use native `details` and `summary`.
The summary shows the saved ticker and exchange when both exist. Closing the disclosure preserves its values and quotation confirmation.
Record tables expose internal UUIDs through CSV ID details. The revealed UUID is selectable for CSV workflows.

### Feedback

| State | Pattern | Meaning and recovery |
| --- | --- | --- |
| Empty | Neutral bordered surface and a concrete next action | Explain how to add data or change filters. Empty pricing routes to instrument settings. |
| Unavailable | Neutral bordered surface with the reason | Explain the missing configuration. Offer a connection check where useful. |
| Loading | Neutral bordered status, `role="status"`, and busy controls | Name the pending task. Preserve the draft. |
| Success | Green text, `role="status"` | Confirm a completed write. |
| Warning | Warm surface or inline warning text | Explain incomplete values or a required review. |
| Error | Red bordered summary, `role="alert"` | Keep input and selection. Give a relevant retry or correction path. |

Completeness follows existing report rules. Observation dates appear separately above totals and in the source tables. No age threshold changes valuation semantics.
Automatic pricing shows source dates in its review table. Replacement prices still require an explicit selection.

### Interaction states

Fields and secondary buttons use control-border at rest, then hover and border-hover. Selected navigation and picker options share selected colors.
All keyboard controls and disclosures use the shared focus ring and offset. Disabled controls retain their labels and use reduced opacity.
Use the existing short background transition only when reduced motion is not requested.

## Do's and Don'ts

### Do:

- Do preserve visible keyboard focus and semantic labels.
- Do show observation dates separately from valuation completeness.
- Do retain CSV IDs in accessible record details.
- Do use shared field, checkbox, action, and feedback patterns.

### Don't:

- Don’t use shadows on ordinary working panels.
- Don’t use success styling to imply that observations are recent.
- Don’t add an arbitrary stale-data threshold.
- Don’t change mobile layouts or breakpoints during desktop refinements.

## Desktop refinement conventions

Above the existing 850px breakpoint, transaction editors group trade details and amounts. Reference and note use a named disclosure. Saved-record and metadata tables pin row actions during horizontal scrolling. Numeric headings and sort controls share the value edge. Instrument identity receives a wider column and keeps its full name.

Desktop Reports combine applied scope, observation dates, and completeness guidance above the figures. The history chart precedes period comparison. Import places file selection and preview before a named column-guide disclosure. Mobile keeps its existing composition and breakpoint.

Editable dates retain direct typing and their existing parsers. A calendar button opens the native date picker. Alt+Down opens it from the text field without adding a tab stop to repeated entry. Format guidance remains visible. Optional dates can stay empty. Paste review also accepts YYYY-MM-DD. Automatic pricing retains YYYY-MM-DD input and API dates. There are no editable datetime fields.

The wordmark intentionally remains 1.3rem. It is an identity-specific exception to the type ramp, retained from the established Calm Ledger design.
