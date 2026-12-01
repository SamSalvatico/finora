# Mobile date picker verification

Date: 2026-12-01.

## Behavior

All six date field types now have a calendar button: valuation, price, transaction, cash snapshot, tracking start, and tracking end.
Typed entry remains available. Set date applies a local YYYY-MM-DD value. Cancel leaves the field unchanged.
Optional tracking dates also offer Clear. Choosing or clearing a form date does not save a financial record; Save remains required.
Today beside every required and optional date field applies `dateFromPicker(new Date())` to the field or form draft.
This uses the device's local calendar date as YYYY-MM-DD. It does not save a financial record.
The shortcut stays outside the native dialog because Android has one neutral-button slot, which optional dates use for Clear.
The existing field and calendar labels remain. Today uses `Use today for ${label}` and a 48 dp minimum touch height.

The shared field uses [Expo's supported native date picker](https://docs.expo.dev/versions/latest/sdk/date-time-picker/).
The calendar button dismisses the keyboard. Its label identifies the date field.

## Automated checks

- `pnpm test`: 341 passed, zero failed.
- `pnpm typecheck`: passed.
- `pnpm mobile:typecheck`: passed.
- `pnpm mobile:apk`: passed.
- `git diff --check`: passed.

The three new tests passed after observed failures. They cover local date conversion in positive and negative time zones, leap days, early years, invalid drafts, and fallback immutability.

A focused code review found Android's default 1900 minimum. The field now passes explicit bounds matching the application's four-digit calendar dates.
The reviewer confirmed the correction in source. Native checks confirmed that a date before 1900 can be selected and returned correctly.

## Native checks

Device: Android 16 / API 36 ARM64 emulator, 1080 × 2400 pixels, 420 dpi.
Tests used fictional records. The connected physical phone was not changed.

- All six field types opened a native calendar.
- Required date fields did not show Clear.
- Choosing another day and pressing Cancel preserved the original date.
- Set date applied the selected day.
- Manual date entry remained available.
- A date before 1900 could be selected and returned as `1899-12-29`.
- Both optional tracking fields showed Clear. Setting and clearing a tracking start date restored the original empty form value.
- Cancel preserved an empty optional tracking end date.
- Closing the unchanged cash and transaction forms did not request a discard decision.
- The optional calendar remained readable in dark mode with a 1.3 font scale. All three actions remained visible.

Android can initially display January 1900 in the month grid for an earlier selected date. Previous month permits selecting a day in December 1899.

The original light theme and 1.0 font scale were restored after verification.

### Today shortcut follow-up

Device: Pixel 9 Pro Android 15 / API 35 ARM64 emulator (`emulator-5554`), 1280 × 2856 pixels, 480 dpi.
Every ADB action targeted this emulator explicitly. No physical phone was installed on or changed.

- Today was visible and usable for all six date field types. Existing calendar and field accessibility labels remained present.
- Required Set date applied `2026-12-02`. Selecting another day and pressing Cancel preserved `2026-12-01`. Clear remained absent.
- In Pacific/Kiritimati, the device date was `2026-12-02` while UTC was `2026-12-01`. Today replaced a typed `2024-02-29` with `2026-12-02`.
- Both empty optional tracking fields accepted Today as `2026-12-02`. Clear emptied tracking start. Cancel preserved tracking end. Set date still applied another selected day.
- Closing the changed account form showed the discard prompt. Discard left the account count at one.
- Today changed an existing transaction draft from `2026-11-30` to `2026-12-01`. Discard and reopen retained the saved `2026-11-30` date and all three transactions.
- The cash date shortcut worked. Price Today replaced a typed `2024-02-29` with the local `2026-12-01` date. No financial record was saved.
- Dark mode and 1.3 font scale kept both Today buttons, full date values, Save, and all three optional dialog actions visible.
- Today replaced an invalid typed tracking draft and dismissed the keyboard. Long visual field labels used Paper's ellipsis; full accessibility labels remained available.
- The original light theme, 1.0 font scale, and Europe/Rome time zone were restored.

The app was restarted after changing the emulator time zone for the local-date check.
The full test suite passed again: 341 tests, zero failures. Root and mobile type checks and the APK build passed.
The initial sandboxed test run blocked four OAuth tests from opening localhost sockets. The full rerun with socket access passed.

## Screenshots

- [Valuation calendar, light](valuation-calendar-light.png)
- [Optional tracking calendar, dark and large text](optional-calendar-dark-large.png)
- [Required Today shortcut, light](today-required-light.png)
- [Optional Today shortcuts, dark and large text](today-optional-dark-large.png)
- [Optional calendar after Today, dark and large text](today-optional-calendar-dark-large.png)

## Build

APK: `apps/mobile/artifacts/financial-life.apk`.

SHA-256: `2dd05a123a6925c461b50dd362d8f9d64ee0ad9de0c0f05e002d03b711546ea1`.

## Limits

Physical-device interaction and an actual TalkBack session were not tested. Native accessibility labels were inspected in the UI hierarchy.
