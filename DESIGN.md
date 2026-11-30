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

<!-- impeccable:design-map -->
Name: Financial Life
Colors: primary: primary #235e63; neutral: ink #26383d; semantic: success #24623e; primary: primary-hover #17484d; neutral: muted #53676c; neutral: canvas #f5f6f4; neutral: surface #fff (+15 more in the sidecar)
Fonts: -apple-system (headline, title, body, label, small, caption, figure)
Spacing: 1 0.25rem, 2 0.5rem, 3 0.75rem, 4 1rem, 5 1.5rem, 6 2rem, 7 3rem
Radius: input 4px, control 5px
North Star: "The Calm Ledger"
Don't:
- Don’t use shadows on ordinary working panels.
- Don’t use success styling to imply that observations are recent.
- Don’t add an arbitrary stale-data threshold.
- Don’t change mobile layouts or breakpoints during desktop refinements.
Do:
- Do preserve visible keyboard focus and semantic labels.
- Do show observation dates separately from valuation completeness.
- Do retain CSV IDs in accessible record details.
- Do use shared field, checkbox, action, and feedback patterns.
Map: client/styles.css
Map: .impeccable/design.json
Map: docs/design.md
Full: .impeccable/design-full.md (read a section when you need its detail)
