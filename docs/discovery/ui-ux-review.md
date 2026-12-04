# UI and UX review skill selection

Use **Impeccable** to review and refine the current Vault In Time interface. Start with `critique` to identify usability and design issues. Use `audit` for technical findings, then `polish` to address agreed findings within the existing Signal design. [Impeccable critique](https://impeccable.style/docs/critique/) · [Audit](https://impeccable.style/docs/audit/) · [Polish](https://impeccable.style/docs/polish/) · [Signal design](../../DESIGN.md)

## Skill comparison

| Skill | Role in this project |
| --- | --- |
| Impeccable | Leads the review. Covers task clarity, visual hierarchy, accessibility, and design consistency. Select the app by its target path so each review loads the correct platform context and the shared design. Impeccable labels native support alpha. Its Android guidance covers touch targets, screen readers, and platform conventions. Live Mode and the browser detector apply to web. [Context files](https://impeccable.style/docs/context/) · [Audit](https://impeccable.style/docs/audit/) |
| Frontend Design | Use when a new surface or an approved redesign needs visual direction. The skill develops a design concept, palette, typography, and layout, then reviews the result against the brief. [Anthropic skill instructions](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) |
| Web Interface Guidelines | Use as a targeted second pass on web code. The Vercel checklist covers HTML semantics, keyboard focus, form behavior, and related browser details. It reports findings by file and line. Use W3C criteria when evaluating WCAG conformance. [Vercel review rules](https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |

## Agreed first pass

Start with **Records → Transactions → enter, find, and correct a transaction**. Both apps support this task, and repeated record entry is a product priority. Compare financial terms, quantity precision, validation, and how easily users can find and edit a saved record. Use Signal for the shared design and each platform’s conventions for its controls. [Product context](../../PRODUCT.md) · [Web records guide](../records.md) · [Android Records source](../../apps/mobile/src/screens/Records.tsx) · [Signal design](../../DESIGN.md)

A Playwright preflight with fictional records identified two points to check. At 390 × 844, the first saved record was below the visible area with search and sort in use. The list displayed a quantity of `12.13` while the editor retained `12.125`. The focused test passed. [Browser test](../../tests/browser/signal.spec.ts) · [Web transaction table](../../apps/web/src/Entry.tsx#L626) · [Number formatting](../../apps/web/src/api.ts#L89)

1. **Web and macOS.** Target `apps/web`. The macOS launcher opens this same browser interface. Complete the task with the keyboard at wide and narrow viewports. For a targeted Vercel pass, check whether the main navigation buttons give users the browser behavior they expect from page destinations. [Web product context](../../apps/web/PRODUCT.md) · [macOS launcher context](../../apps/desktop/PRODUCT.md) · [Web navigation source](../../apps/web/src/App.tsx#L247) · [Vercel review rules](https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md)
2. **Android.** Target `apps/mobile`, the native React Native companion. The source confirms the transaction list and editor path. It also shows an empty message that directs users to **Transfer**, which Settings calls **Import & export**. Verify the task on an Android emulator or device. Check keyboard insets, system Back, TalkBack, font scaling, and light and dark themes. [Android Records source](../../apps/mobile/src/screens/Records.tsx#L28) · [Settings source](../../apps/mobile/src/screens/Settings.tsx#L13) · [Android product context](../../apps/mobile/PRODUCT.md) · [Android accessibility testing](https://developer.android.com/guide/topics/ui/accessibility/testing)
3. **Refinement.** Agree on priority findings before running `polish`. Preserve financial meanings and calculations. Check the same task after changes. Consult `DESIGN.md` before changing shared patterns. [Product context](../../PRODUCT.md) · [Impeccable polish](https://impeccable.style/docs/polish/)

## Review results

The first pass covered the same add, find, and correct task on web and Android. The review used fictional records. The agreed alignment covers financial terms, displayed precision, and feedback. Each platform uses its own controls and layout conventions.

- **Web, 25/40.** The ledger rounds exact quantities and quotes. The settlement column uses the same label for entered and calculated amounts. Add can resume a hidden edit. The active navigation label measured 1.4:1 contrast on hover. The narrow layout puts secondary controls before results. The focused Playwright correction test passed. [Web editor](../../apps/web/src/Entry.tsx#L453) · [Ledger display](../../apps/web/src/Entry.tsx#L599) · [Navigation hover](../../apps/web/src/styles.css#L1180) · [Correction test](../../tests/browser/table-filters.spec.ts#L219)
- **Android, 24/40.** The emulator kept exact quantities in the list and kept Save above the keyboard. An edit that leaves the active search appears to disappear without confirmation. Validation exposes `accountId`, and Redemption truncates at 1.3× text. [Editor completion](../../apps/mobile/App.tsx#L81) · [Validation messages](../../apps/mobile/src/errors.ts#L5) · [Action control](../../apps/mobile/src/screens/Editor.tsx#L125)

## Agreed refinements

- Give **Add transaction** and **Resume edit** distinct actions. Keep the edit draft when a user starts a new transaction.
- Show exact quantities and quotes. Show one transaction amount with its source. Use **Actual settlement total** when the user has entered one and **Trade value before fees** for the calculated value. [Financial terms](../../GLOSSARY.md)
- Keep the active web navigation label readable on hover. Keep all Android transaction action labels readable with larger text.
- Keep Android search after saving. Confirm the save and offer **Clear search** when the saved transaction falls out of the results. Put plain-language validation by the affected control.

## Verification

Chromium verified separate add and edit drafts, exact transaction inputs, amount labels, and active navigation contrast. A Pixel 8 emulator verified validation beside the affected field, save feedback under an active search, and the full Redemption label in dark mode at 1.3× text.
