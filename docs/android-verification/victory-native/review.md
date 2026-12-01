# Victory Native chart integration

Date: 2026-12-01.
Status: implemented and verified on the Android emulator.

## Change

Native Overview uses Victory Native for the exposure donut and asset history. Web retains Recharts.
The choice follows the [chart library research and user decision](../../discovery/chart-libraries.md).

History uses steps because saved observations carry forward. It keeps missing-value gaps, negative values, isolated observations, and exact textual readouts.
The donut keeps exposure colors, narrow slice gaps, filtered Portfolio details, and text alternatives.
Previous/next-day buttons remain available. Native chart gestures use Gesture Handler. Path transitions honor the system reduced-motion setting.

## Dependencies

Exact direct versions:

- `victory-native`: 43.1.1.
- `react-native-skia`: 2.15.7.
- `react-native-reanimated`: 4.7.1.
- `react-native-worklets`: 0.13.0.
- `react-native-gesture-handler`: 3.3.0.

Reanimated, Worklets, and Gesture Handler match Expo 58's local compatibility map. The current Victory Native release requires the unscoped Skia package.

## Automated validation

- Baseline suite: 341 passed, zero failed.
- Updated suite: 343 passed, zero failed.
- Root TypeScript check: passed.
- Web production build: passed.
- Mobile TypeScript check: passed after the final UI correction.
- `pnpm mobile:apk`: passed with the new native modules.
- Final UI corrections: Gradle `:app:assembleRelease` passed using the existing native configuration and ARM64 target.

The two added tests first failed, then passed after implementation. They check chart-input nulls and source decimal preservation, and donut tap selection.
Existing tests cover calendar ranges, unknown-value gaps, negative cash, and nonzero scales for zero or missing history.

The first sandboxed suite could not open local listeners. The suite passed with local loopback access.

## Code review

Independent review found repeated full-history transformation during inspection. Stable series keys and a memoized domain resolve that issue.
The reviewer confirmed the correction and reported no remaining static findings. This is not a frame-rate measurement.
The reviewer also checked the plot clipping correction. Lines retain plot clipping; isolated and selected markers render within the canvas padding.

## Native validation

Device: Android 16 / API 36 ARM64 emulator, 1080 × 2400 pixels, density 420. The emulator uses temporary disk changes.
The connected physical phone was not used. All financial records came from a fictional dataset generated in memory.

- Empty Overview retains its next action and history notice.
- The populated report shows 29600.00 EUR total, 16100.00 EUR investments, and 13500.00 EUR cash.
- Tapping the equity slice opens only the equity holding. Android Back returns to Overview.
- History tap inspection selects 2026-10-03 and shows 28400.00 EUR total, 15900.00 EUR investments, and 12500.00 EUR cash.
- The next-day button selects 2026-10-04. Horizontal dragging selects 2026-10-28.
- A vertical gesture starting inside the chart scrolls the page. It preserves the selected date, 2026-10-28.
- On 2026-01-03, negative cash remains -500.00 EUR. The total is 14400.00 EUR and investments are 14900.00 EUR.
- Unknown totals and cash on 2026-01-02 remain “Unknown.” The known investment amount remains available.
- Total and cash each have one isolated known observation in that short range. Both markers remain visible; no line crosses their missing values.
- Light and dark themes retain distinct series colors and dash patterns. Font scale 1.3 retains readable values and controls.
- Expanded layout was checked at emulator density 192, font scale 1.3, and dark theme after a fresh app start.
- Runtime logs contain no AndroidRuntime or ReactNativeJS errors from these checks.

Visual checks found duplicate default grid lines, clipped edge markers, and a clipped negative-value currency suffix. The final build corrects all three.
The emulator's original density, text scale, and light theme were restored.

## Screenshots

- [Empty state](empty-light.png).
- [Allocation](allocation-light.png).
- [History](history-light.png).
- [Dark theme and large text](history-dark-large.png).
- [Expanded layout](expanded-dark-large.png).
- [Negative cash and missing history](negative-gaps-light.png).

## Build artifact

APK: `apps/mobile/artifacts/financial-life.apk`.

SHA-256: `328e746d5c82c0a042af6447f5374e7dca7497305816f15385d80a9f7c8c5efc`.

The build reports existing Gradle deprecation warnings. It succeeds.

## Limits

Physical-device performance, motion timing, and an actual TalkBack session are not verified. Expanded layout uses emulation rather than tablet hardware.
Reduced-motion handling is configured through Reanimated's system setting; animation timing was not instrumented.
