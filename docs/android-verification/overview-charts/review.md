# Mobile Overview verification

Date: 2026-12-01.

## Result

Overview now shows total tracked assets, exposure allocation, asset history, and compact unrealized profit/loss. Complete holdings and cash lists open in Portfolio details.

History defaults to 3M. The available periods are 1M, 3M, 6M, 1Y, and All. Charts use the existing financial reports.

## Automated checks

- `pnpm test`: 338 passed, zero failed.
- `pnpm typecheck`: passed.
- `pnpm mobile:typecheck`: passed.
- `pnpm mobile:apk`: passed. The release includes the native SVG module.
- `git diff --check`: passed.

The new history tests cover calendar month boundaries, leap years, available-history limits, unknown-value gaps, negative cash, and a nonzero chart scale.
The existing allocation test covers incomplete groups and negative balances.

An independent code review found two minor issues. Normal navigation now clears price-repair context. Accessible allocation labels now include partial group subtotals.
The reviewer checked both corrections and the date-input focus correction. No review findings remain.

## Native checks

Device: Android 16 / API 36 ARM64 emulator. Compact mode uses 1080 × 2400 pixels at 420 dpi.
Expanded mode uses the same emulator at 192 dpi. Dark mode and a 1.3 font scale were also checked.
All records are fictional. No personal dataset was imported or changed.

- The empty state gives a useful next action.
- The populated report shows 29400.00 EUR total, 15900.00 EUR investments, and 13500.00 EUR cash.
- The donut shows cash at 45.9%, equity at 37.4%, and government bonds at 16.7%.
- Tapping the equity slice opens only the equity holding, with its quantity and saved price date.
- Android Back returns to Overview. The valuation date and selected history period remain unchanged.
- The 6M control starts history on 2026-06-01 for a 2026-12-01 valuation.
- History inspection shows exact dated values. On 2026-08-31, the total is 27450.00 EUR, investments are 15450.00 EUR, and cash is 12000.00 EUR.
- The next-day control moves inspection to 2026-09-01.
- An incomplete valuation on 2026-01-02 shows a known subtotal of 16000.00 EUR and one missing cash value.
- Review missing data opens the missing account. Add cash snapshot preselects that account and the valuation date.
- Saving a fictional negative cash snapshot updates the historical total to 14000.00 EUR and cash to -500.00 EUR. Allocation percentages remain unavailable.
- Deleting a character from the valuation date retains keyboard focus. The input stays mounted while the date is incomplete.
- Compact and expanded layouts retain readable values and navigation. The original emulator density, light mode, and 1.0 font scale were restored.

The first date-edit check reproduced focus loss. The corrected APK passed the same incomplete-date focus check.

## Screenshots

- [Allocation, light](allocation-light.png)
- [History, light](history-light.png)
- [Equity details](equity-details.png)
- [Empty state](empty-light.png)
- [Allocation, dark and large text](allocation-dark-large.png)
- [Incomplete valuation, dark and large text](incomplete-dark-large.png)
- [Negative cash, dark and large text](negative-cash-dark-large.png)
- [Expanded layout, dark and large text](expanded-dark-large.png)

## Donut color refinement

Cash now uses orange, equity uses blue, and government bonds use green. The remaining exposures also use distinct category hues.
Narrow gaps separate slices. The gaps shrink for small slices so those slices remain visible.
Labels and detail indicators use the same category colors. Dark mode uses brighter variants.

All eight category colors exceed 4.1:1 contrast against the light canvas and 7.5:1 against the dark canvas.
Mobile type checking and the Android release build passed again. The updated palette was inspected on the emulator in both themes.

Current palette screenshots:

- [Light theme](allocation-contrast-light.png)
- [Dark theme](allocation-contrast-dark.png)

The earlier screenshots above retain the initial palette and its original verification states.

## Build

APK: `apps/mobile/artifacts/financial-life.apk`.

SHA-256: `90581e214fc10643480f18adb9696268eee6eadabeb63767ffd41ee1e1e6a2f8`.

Charts use [Expo's supported SVG module](https://docs.expo.dev/versions/latest/sdk/svg/).
Gradle reports existing deprecation warnings for a future Gradle 10 upgrade. The release build succeeds.

## Limits

Physical-device gestures and an actual TalkBack session were not tested. Accessibility labels and button actions were inspected in the native UI hierarchy.
