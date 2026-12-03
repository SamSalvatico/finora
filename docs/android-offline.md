# Offline Android companion

The companion runs independently of the desktop API. Financial reads and edits use local SQLite. Price fetching and optional Google Drive sync require internet access.

## Build and install

The target is a Pixel 8 Pro running Android 17. The APK contains ARM64 native libraries and its JavaScript bundle. It needs no Metro server, desktop server, Expo account, or cloud build service.

Requirements verified for this checkout:

| Component | Version |
| --- | --- |
| Node | 26.13.0 or newer |
| pnpm | 12.18.0 |
| Expo | 58.1.0 (SDK 58) |
| React Native | 0.88.1 |
| Mobile React | 19.3.0 |
| Expo SQLite | 58.0.18 |
| Java | Zulu OpenJDK 17.0.21.1 |
| Gradle wrapper | 9.4.1 |
| Android compile SDK | 37 |
| Android target SDK | 36 |

Desktop direct dependencies remain unchanged. Mobile owns its separate React version. See [Expo's SDK matrix](https://docs.expo.dev/versions/latest/), [monorepo guidance](https://docs.expo.dev/guides/monorepos/), and [SQLite API](https://docs.expo.dev/versions/latest/sdk/sqlite/).

1. Run `pnpm install --frozen-lockfile` from the repository root.
2. Set `ANDROID_HOME` if the SDK is not at `~/Library/Android/sdk`. Use Java 17 for this build.
3. Run `pnpm mobile:apk`.
4. Find `apps/mobile/artifacts/vault-in-time.apk` and its `.sha256` file.
5. Copy the APK to the phone. Open it in Files and permit installation from that source when Android asks.
6. Open Vault In Time. It starts with an empty local dataset. To import a complete desktop JSON backup, open **Settings** and choose **Import & export**. To enter records, open **Records**.

With USB debugging enabled, install with `adb install -r apps/mobile/artifacts/vault-in-time.apk`. Choose a device with `adb -s SERIAL` if more than one is connected. Do not uninstall an existing copy to upgrade: uninstalling removes its local records and credentials.

The build script generates a personal signing key once. Keep both `apps/mobile/financial-life.keystore` and `apps/mobile/.android-signing.json` in a private backup. These files are ignored by git. Future APK upgrades need the same signing identity. The JSON file contains the signing password. Do not publish either file.

`apps/mobile/android/` is generated and ignored. The build script applies local release signing after Expo prebuild. No generated native project or APK is committed.

## Using the app

- **Overview:** choose a valuation date. Read total tracked assets, an exposure donut, asset history, and unrealized profit/loss. History defaults to 3M; choose 1M, 3M, 6M, 1Y, or All. Tap a slice or label to open filtered Portfolio details. Details retain all holdings, cash accounts, and observation dates. Missing inputs show a known subtotal and a Review missing data action. Repair actions open the relevant price or cash-entry task.
- **Records:** create, edit and delete accounts, instruments, cash snapshots and investment transactions. Search by visible fields or record ID. Transaction history and dependency checks apply before a write commits.
- **Prices:** configure the device-local EODHD key, pricing listing and quotation convention. Select instruments and a price date. Fetch, inspect the existing and incoming quotes, then save explicitly. Cached quotes can be reviewed offline. Manual price observations are also available.
- **Settings** gives access to Google Drive sync, backup files, and App unlock. Open **Import & export** to export the complete dataset through Android sharing or select a JSON backup. Review all counts and warnings before you confirm replacement. The previous dataset becomes the recovery copy.

Date fields support typed YYYY-MM-DD entry and a calendar button. Set date applies the selected day; Cancel keeps the current value.
Today beside each date field applies the device's current local calendar date as YYYY-MM-DD.
Optional account tracking dates also offer Clear. Record changes still require Save.

Cash snapshots remain independent of transactions. Optional transaction cash adjustments affect calculated cash only. Imported redemption transactions keep their action and can be edited without conversion into sales. Same-day order remains intact; use desktop to change that order.

The phone includes asset history in Overview. Other historical reports, monthly review editing, allocation planning and bond-calendar editing remain desktop features. Their records and completion evidence remain in the phone dataset and its exports. An edit that affects a review marks affected current checks for review through the existing SQLite triggers. Historical completion evidence stays retained.

JSON exports contain unencrypted financial data. Provider credentials stay in Android SecureStore and never enter financial backups. Destination day settings remain unchanged during import. The phone accepts JSON files up to 64 MiB; malformed, corrupt or incompatible files cannot replace the dataset.

A successful replacement rotates the recovery copy once. A repeated operation with the same identity returns its saved result. If the process stops before commit, SQLite rolls back the replacement and retains the previous dataset and recovery copy. **Import & export** shows the last replacement result after restart.

## Native verification

Run the isolated verification build with `pnpm --filter @financial-life/mobile checks:apk`. It uses application ID `app.financiallife.companion.checks` and database `native-checks.sqlite`. It cannot access the personal application's storage.

The test fixture is fictional. It contains records in every portable table, including income, bond schedules, receipt links, allocation settings, import and price receipts, current monthly checks, historical completion versions and an unidentified historical instrument.

The verification build logs lines prefixed `FL_CHECK` and native export chunks prefixed `FL_EXPORT`. A complete run ends with `ALL_NATIVE_CHECKS_PASSED`. Native interruption checks use these commands after installing the checks APK:

```sh
adb shell am start -W -a android.intent.action.VIEW \
  -d 'financiallife://checks?phase=prepare-crash' \
  app.financiallife.companion.checks
# Wait for FL_CHECK READY_TO_KILL in logcat, then:
adb shell am force-stop app.financiallife.companion.checks
adb shell am start -W -a android.intent.action.VIEW \
  -d 'financiallife://checks?phase=recover' \
  app.financiallife.companion.checks
```

The normal APK excludes the verification entry point and fixture from its JavaScript bundle. The check APK emits fictional backup data to logs for desktop round-trip validation. Do not adapt that logging to the personal database.

Verification results and APK identity are recorded below after the local build and emulator checks finish.

## Physical Pixel checks

These checks require the phone and its owner. Emulator evidence cannot replace them.

- Install the APK on Android 17. Confirm the app opens without Metro or desktop services.
- Enable airplane mode. Import a desktop backup from Files. Check totals, holdings, cash, allocation and source dates against desktop.
- Create and edit each record type. Cancel an edit and a deletion. Confirm that invalid sale histories and dependent deletions fail.
- Force-stop and reopen after committed edits. Confirm that offline data remains. Test replacement and recovery with disposable data first.
- Export through Android sharing, then import that file on desktop. Compare retained desktop-only records and review evidence.
- Save the local EODHD credential. Restart, fetch a valid EUR listing/date, inspect the quote, and save it separately. Verify a failed or disconnected request changes no saved price.
- Check the keyboard, Back gesture, display cutout, navigation bar, dark theme and large font settings.
- Install a rebuilt APK with the same signing key using an upgrade. Confirm records and the local provider credential remain.

For optional encrypted Google Drive sync, see the [setup guide and remaining device checks](google-drive-product-setup.md).

## Verification results — 2026-11-30

- Node/API tests: **247 passed**, including financial parity, complete backup round trips, invalid histories, nested rollback, stale requests, document root validation, provider deadlines and Hermes-compatible arrays.
- Browser tests: **98 passed** after shared allocation extraction. Production desktop build passed.
- Root and mobile type checks, Expo version checks, Android Metro export and frozen installation passed.
- Real native driver: Android 16 / API 36 emulator, ARM64, 1080×2400 at 420 dpi. Every populated portable table and the holdings report matched the fictional desktop fixture.
- The actual Android export validated and restored on desktop. All 20 tables and historical review completion evidence survived.
- Native SecureStore, negative cash snapshots, weighted-average cost, duplicate save retry, nested rollback and restore retry passed.
- Force-stop during an unfinished replacement preserved the previous complete dataset, recovery copy and durable not-applied receipt after restart.
- Standalone UI: Android document picker import, explicit confirmation, correct overview, dirty-form Back/discard, preserved record collection and offline force-stop/restart passed.
- Native screenshots cover light theme, dark theme, 1.3 font scale, keyboard insets, quote review and replacement confirmation. Physical Pixel and live EODHD checks remain unperformed.

The verification entry point and Node-only data modules are absent from the normal APK's Metro source map. The normal APK opens the financial Overview, rather than the native verification screen.

See [native test output](android-verification/native-results.txt), [overview](android-verification/overview-light.png), [large-text holdings](android-verification/holdings-dark-large.png), [keyboard](android-verification/editor-keyboard-light.png), and [replacement confirmation](android-verification/import-confirmation-light.png).

The first native test exposed missing ES2023 array methods in Hermes. Shared code now uses equivalent copying sorts. Review also led to shared allocation calculations, renewed listing acknowledgement after edits, stale request guards, full provider deadlines, and rejection of document roots that could select internal actions. Focused regression tests cover these corrections.

## Delivery APK identity

- File used for this check: `apps/mobile/artifacts/financial-life.apk` (approximately 24 MiB, ARM64).
- Application ID: `app.financiallife.companion`; version `0.1.0`, version code `1`.
- SHA-256: `2dd05a123a6925c461b50dd362d8f9d64ee0ad9de0c0f05e002d03b711546ea1`.
- Signing certificate SHA-256: `f14e80d43781105891cebe7019c51b57ae3746d31eda334ba270e0ea6fcb40ee`.
- Android APK signature verification passed. An upgrade installation on the emulator retained the imported dataset.

The build script declares its verification-entry environment flag as a Gradle bundle-task input. Switching between check and personal builds invalidates the embedded bundle. The delivery source map was checked against all current mobile source files and contains no verification fixture, verification entry point or Node data module.
