# Offline Android Companion Implementation Plan

> **For agentic workers:** Use `executing-plans` to implement this plan task by task. The user authorizes planning and inline implementation. Use one fresh whole-branch reviewer before delivery.

**Goal:** Deliver a manually installable Android app that reads and edits the complete local financial dataset without a desktop server.

**Architecture:** Extract existing SQLite operations into platform-neutral modules, with a small synchronous driver contract. Keep Node entry points as compatibility facades. Expo SQLite implements the same contract and uses the same migrations. Native screens compose these operations; JSON transfer uses the existing complete backup format and replacement protocol.

**Tech Stack:** pnpm 12.18.0, Node >=26.13.0, TypeScript, Expo SDK 58, its supported React Native/React versions, Expo SQLite, SecureStore, DocumentPicker, FileSystem and Sharing. Use Material 3 components with the existing Calm Ledger colors. Pin resolved versions in the mobile manifest and lockfile.

**Spec:** [Android companion design](../../android-companion-design.md), ADRs 0011–0013, and the user's confirmed offline-stage requirements.

## Global constraints

- Personal Pixel 8 Pro running Android 17; manual APK installation.
- Do not push or merge. Work on `codex/android-offline` in the requested checkout.
- Desktop dependency versions remain unchanged unless a demonstrated compatibility problem requires a change.
- Use one pnpm lockfile and explicit `workspace:*` local dependencies.
- Domain remains free of platform APIs. Mobile runtime imports must not reach Node modules, `better-sqlite3`, filesystem SQL loaders, or API composition.
- Retain all 20 portable tables, exact decimal text, desktop-only records, saved review decisions, completion evidence, and operational receipts.
- JSON import means complete validated replacement, explicit confirmation, retained local recovery copy, and one atomic SQLite transaction.
- Provider credentials stay in Android secure storage, separate from financial backups. Fetching and saving quotes remain separate actions.
- Preserve independent cash snapshots, weighted-average cost, transaction order, sale-history validation, explicit actual totals, and existing dependency restrictions.
- Do not implement Drive, encryption, synchronization metadata, or conflict UI. Later synchronization must preserve the agreed read-only behavior.
- After each successful commit, run `tokensave sync` immediately in this checkout and confirm success.

## Review focus

1. A restore preview must become invalid after any destination or listing change; stale UI and in-flight quote requests must not alter a replaced dataset.
2. Process death during writes, migration, or restore must preserve the previous complete dataset and recovery copy; successful retries must not duplicate records.
3. Imported desktop evidence must survive phone edits and an export back to desktop, including evidence that references deleted records.
4. Missing prices/cash and percentage quotations must remain visibly incomplete and financially identical to desktop results.
5. Android Back, keyboard, large text, dark theme, and system insets must leave review, cancellation, and destructive confirmation usable.

## File structure and interfaces

- `packages/data/src/database.ts`: structural synchronous SQLite contract (`prepare`, `exec`, `pragma`, nested `transaction`, `close`). Existing better-sqlite3 objects satisfy it directly.
- `packages/data/src/portable/*`: existing records, cash, income, reports, planning, bonds, returns, review and backup-evidence operations, extracted without changing their financial behavior.
- `packages/data/src/portable/crypto.ts`: portable SHA-256 and secure runtime UUID generation. Verify hash equivalence to Node.
- `packages/data/src/portable/backups.ts`: `createBackupService(openMemory, applicationVersion)` returns existing backup functions. A supplied in-memory driver validates complete datasets without importing a Node factory.
- `packages/data/src/migrations.ts`: generated SQL strings and portable migration runner. `scripts/generate-migrations.mjs` keeps checked-in strings identical to SQL assets.
- `packages/data/src/expo.ts`: `adaptExpoDatabase(native)` maps Expo sync APIs and nested savepoints to the shared contract. `openExpoDatabase(openNative, name)` configures foreign keys, durable journaling and migrations.
- `packages/data/src/portable/prices.ts`: existing fetch/review/commit functions and direct EODHD transport; Node service remains a facade. Reject a changed dataset after awaited network work.
- `packages/data/src/node/*`: preserve published Node subpaths and API signatures; Node-only CSV/import adapters stay here.
- `apps/mobile`: Expo configuration, native entry point, Material theme, SQLite/secure-storage composition, screen components, JSON document transfer, and build scripts.
- `tests/mobile-data.test.ts`: driver parity, hashes, backup/evidence round trips, rollback, retry and stale fetch checks against real SQLite.
- `apps/mobile/src/native-checks.ts`: opt-in native test entry point using actual Expo SQLite; emit deterministic results for emulator verification without touching the personal database.
- `docs/android-offline.md`: build/install instructions, native verification evidence, APK checksum and physical-device checklist.

## Task 1: Verify toolchain and establish the native dependency boundary

**Files:** `apps/mobile/package.json`, `app.json`, `index.ts`, `tsconfig.json`, `metro.config.cjs`, root `package.json`/`tsconfig.json`, `pnpm-lock.yaml`, `.gitignore`, this plan.

**Interfaces:** Root desktop commands keep their behavior. Add `mobile:start`, `mobile:typecheck`, `mobile:bundle`, `mobile:apk`. Mobile owns its React and React Native versions. Metro uses Expo monorepo defaults.

- [x] Verify registry versions against Expo's SDK matrix, SQLite documentation, pnpm isolated dependency guidance, and Android build requirements. Record exact versions and sources below.
- [x] Confirm baseline: `pnpm test` → 229 pass; `pnpm typecheck` → exit 0.
- [x] Pin Expo SDK 58 and resolve its compatible native modules using `expo install`; preserve desktop direct versions.
- [x] Configure an Android-only standalone app, application ID `app.financiallife.companion`, local database name, backups disabled at OS level, and no cleartext traffic requirement. Disable OTA updates; the installed APK contains its JavaScript.
- [x] Verify `expo install --check`, independent mobile type checking, Metro export, and a frozen installation. No desktop React upgrade.
- [x] Commit the runnable native shell and immediately sync TokenSave.

## Task 2: Share existing financial operations and implement the SQLite adapter

**Files:** database contract, portable modules, migrations, Node facades, Expo adapter, package exports, `tests/mobile-data.test.ts`.

**Consumes:** Existing `Collection`, `RecordMap`, domain contracts, SQL migrations 001–013, existing Node persistence tests.

**Produces:** Portable `listRecords`, `createMetadata`, `mutateRecord`, `saveBatch`, `saveManualTransaction`, `holdings`, and complete backup service with existing signatures. `openExpoDatabase(openNative, name): Database` requires no Node imports.

- [x] Write a driver contract test first: Node-backed Expo-shaped calls must migrate an empty file, reopen it, and return identical holdings after buys, partial sales, percentage quotations, explicit totals, cash snapshots and adjustments.
- [x] Run `node --test tests/mobile-data.test.ts`; expect missing portable entry points before extraction.
- [x] Extract existing implementations and replace only platform types, crypto calls, SQL loading, and scratch-database construction. Preserve Node subpath exports and external API signatures.
- [x] Generate migration strings from the unchanged SQL files. Test byte equality and reject databases with a newer schema version.
- [x] Implement sync execution, bind conversion, statement finalization, `PRAGMA` values and nested savepoints. Roll back on errors, including failure inside a nested write.
- [x] Add portable hash equivalence tests against `node:crypto`, including Unicode and saved evidence. Use a maintained pure JS SHA-256 implementation; UUIDs use the platform's secure generator.
- [x] Add desktop → Expo-shaped driver → desktop full backup round trip with monthly completion evidence, bond records, income, allocation settings, import/price/manual receipts, and deleted historical identities.
- [x] Exercise rejected oversells, dependent deletion, invalid evidence, corrupt checksums, unknown formats/fields, changed preview, empty replacement, recovery rotation and idempotent retry. Inject a trigger failure to prove rollback.
- [x] Run `pnpm test` and `pnpm typecheck`; expect all desktop and new data tests to pass.
- [x] Commit and immediately sync TokenSave.

## Task 3: Implement the offline native interface

**Files:** `apps/mobile/App.tsx`, `src/theme.ts`, `src/components.tsx`, `src/storage.ts`, `src/screens/*`, mobile surface brief.

**Consumes:** Task 2 portable operations and domain contracts.

**Produces:** Four destinations: Overview, Records, Prices, Transfer. Records provides account, instrument, cash snapshot and investment transaction maintenance. Overview uses the existing holdings report.

- [x] Apply Impeccable Android guidance and the existing Calm Ledger identity. Record a native surface brief: Operate mode, primary task, navigation, empty/error states, light/dark roles, font roles and 48dp targets.
- [x] Use Material 3 native components, safe-area insets, scrollable forms, system Back, labelled controls, error feedback, and cancellation without writes. Use compact bottom navigation; adapt navigation at expanded widths.
- [x] Show total tracked assets, known subtotal when incomplete, missing inputs, investment value, cash by account with source dates, holdings, quantities, average cost, unrealized profit/loss and saved price dates. Show allocation by exposure using decimal calculations, with incomplete states.
- [x] Build create/edit/delete forms for accounts and instruments with all fields needed to preserve existing metadata. Show IDs in accessible record details. Retain fields outside the mobile interface when patching imported records.
- [x] Build cash snapshot create/edit/delete, including negative balances and date changes. Transaction forms support buy/sell, quantity, quote, fee, actual total, date, account, instrument, reference and notes. Preserve imported redemption action and cash-adjustment state on edit.
- [x] Use stable save identities for manual transactions. Disable repeated submissions. Show dependency errors and history failures; confirm deletion. Never delete dependent desktop records to make a mobile action succeed.
- [x] Verify create/edit/cancel/delete flows on an emulator, offline restart, missing valuations, percentage quotations, and accessible large-text forms.
- [x] Run type checking and Metro Android export; commit and immediately sync TokenSave.

## Task 4: Implement explicit full JSON transfer and direct price review

**Files:** portable prices module, API price facade, mobile Transfer/Prices screens, `src/transfer.ts`, storage/configuration, focused tests.

**Consumes:** Task 2 backup service, existing fetch/review/commit rules and EODHD spacing validation.

**Produces:** Native document picker import, shareable JSON export, complete restore preview/confirmation/recovery, secure local EODHD key configuration, direct HTTPS quote fetching, review and separate save.

- [x] Write tests first for in-flight fetch completing after replacement, changed listing, failed provider, review invalidation, save retry and credentials absent from all backup sections.
- [x] Extract the existing EODHD transport and price operations. Retain EUR listing verification, date spacing, cache reuse, price-date validation, listing quotation confirmation, replacement review and save receipts. Check dataset generation after each awaited provider response.
- [x] Use SecureStore for the local provider key. Keep it out of financial SQLite tables, JSON, logs and errors. Use a masked field and explicit save/clear actions.
- [x] Implement file selection and complete validation before showing incoming/current counts, warnings, compatibility and configuration differences. Require explicit replacement confirmation; a cancelled picker or preview makes no writes.
- [x] Use the existing atomic restore/recovery protocol. Offer recovery preview/restore and export of the retained recovery copy. Keep operation IDs stable for retries; show actual committed/not-applied state after restart.
- [x] Export UTF-8 JSON through Android sharing. Explain that exports are unencrypted and contain financial records. Preserve the complete dataset rather than serializing visible mobile collections only.
- [x] Verify phone-only quote failure/retry and offline review/save of cached quotes; transfer a desktop backup through the actual native adapter and validate the exported result on desktop.
- [x] Run full data/API tests, mobile type checking and Android bundling. Commit and immediately sync TokenSave.

## Task 5: Native recovery, regressions, APK and review

**Files:** opt-in native checks, APK build script, Android guide, plan results; focused fixes only.

**Consumes:** All prior tasks. Native checks must use a separate test database and fixture, never the user's active dataset.

- [x] Run native Expo SQLite checks on an Android emulator: migrations/reopening, financial parity, complete backup round trips, rollback/recovery, and interruption with force-stop/relaunch. Retain machine-readable results and screenshots.
- [x] Build a release APK with embedded Hermes bundle using local Gradle and a persistent local signing key. Keep signing material and generated native/build output ignored. Verify APK signature and SHA-256. Install on emulator and launch without Metro or desktop server.
- [x] Verify actual light/dark native screens, font scale 1.3, keyboard and Back navigation. Restore emulator settings after checks. Screenshots must come from Android.
- [x] Run `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`, mobile typecheck, Expo compatibility check, Metro export and whitespace checks. Expected: all exit 0; original 229 Node/API and 98 browser checks remain green.
- [x] Dispatch one fresh whole-branch reviewer with the plan, design, ledger, changed files, screenshots and verification results. Fix material findings with regression checks.
- [x] Record exact APK path, signing fingerprint, checksum, emulator results and limitations in `docs/android-offline.md`.
- [x] Leave physical Pixel checks explicit and incomplete until the user installs and exercises the APK: Android 17 install/upgrade, airplane-mode restart and edits, Files/share transfer, secure credential persistence, live provider response, keyboard/gesture behavior and process interruption.
- [x] Commit final results and immediately sync TokenSave. Leave the feature branch local and reviewable. Do not claim physical-device readiness from emulator evidence.

## Compatibility sources and initial evidence

Checked 2026-11-30:

- [Expo SDK matrix](https://docs.expo.dev/versions/latest/): SDK 58 targets React Native 0.88, React 19.3.0, Node >=22.13.x, Android compile SDK 37 / target 36.
- [Expo monorepos](https://docs.expo.dev/guides/monorepos/): use Expo Metro defaults and per-app dependency ownership.
- [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/): synchronous APIs permit reuse of existing transaction operations; prepared statements must be finalized.
- [Local native builds](https://docs.expo.dev/guides/local-app-development/): local Android builds require Java and Android SDK. This machine has Zulu Java 17, SDK platforms 35/36/37 and build tools 35/36/37.
- Registry `expo` latest is 58.1.0. Exact companion module versions will be recorded after `expo install` resolves the SDK bundle.
- Baseline `pnpm test`: 229/229 pass, 0 failures. Main starts at 736e46d, one commit ahead of origin/main.

## Execution record

Task results, commands, changes to the plan, native evidence and remaining gates are appended here during execution.


### Results

Implemented on `codex/android-offline`, based on 736e46d. Plan: df57d58. Expo workspace: 0780fd1. Shared data: 398991b. Offline UI/transfer/pricing: 867b9f5. Review corrections and verification follow on this branch.

- Desktop direct dependency versions remain unchanged.
- Final Node/API suite: 247/247. Browser suite: 98/98. Root/mobile types, frozen install, Expo compatibility, desktop production build and Android bundling pass.
- Real Expo SQLite tests pass on Android 16/API36. The actual Android export restores to desktop with all 20 tables and unchanged historical completion evidence.
- Force-stop during unfinished replacement preserves original data, recovery and durable not-applied status. Offline standalone restart retains imported financial data.
- Impeccable Android review covers native light/dark, font scale 1.3, keyboard, Back/discard, full JSON confirmation and cached quote review. Captures and results: `docs/android-verification/`.
- The installable ARM64 APK and its checksum are generated under `apps/mobile/artifacts/`; build/install instructions and owner checks are in `docs/android-offline.md`.
- The physical Pixel 8 Pro/Android 17 installation, gesture/performance checks and live provider credential/service verification remain **unperformed**. This stage is implemented and emulator-verified; it is not yet declared physically verified or usable on the target phone.
- No Drive synchronization was implemented. The agreed later read-only conflict behavior is unchanged.

### Execution decisions

- Work in the requested checkout on a feature branch. No additional worktree was created; no push or merge was performed.
- Tasks 3 and 4 share one runnable app commit instead of placeholder destinations. Native test scaffolding travels with that commit.
- The pure desktop allocation helper moved to domain during review so mobile preserves negative/unknown component behavior exactly.
- Use copying sorts compatible with the actual Hermes runtime rather than adding a global polyfill or changing desktop dependency versions.
- The available emulator runs Android 16. Keep physical Android 17 verification as an explicit owner gate rather than implying emulator coverage of that OS.
