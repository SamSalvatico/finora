# Drive Sync Simplification Implementation Plan

> **For agentic workers:** Use executing-plans to implement this plan task-by-task. Independent transport and interface work can use parallel agents with separate file ownership.

**Goal:** Sign in to Google, then manually synchronize one automatically discovered encrypted dataset without transferring a connection file.

**Architecture:** Keep the existing immutable encrypted sync protocol, local replica state, and secure keys. Discover the Drive folder and dataset identity before joining or creating. Bind operations to the Google Drive user identity and stop on missing or ambiguous datasets.

**Tech Stack:** TypeScript, Fastify autoload, SQLite, React, Expo, existing Google OAuth and Drive adapters.

**Spec:** `docs/drive-sync-simplification-request.md`

## Global Constraints

- Preserve the desktop financial dataset, existing sync identity, and encryption key.
- Other devices may reconnect through discovery and one recovery-secret entry.
- Keep synchronization manual. Google sign-in must not exchange financial records.
- Confirm recovery-secret retention before first publication.
- Preview and confirm replacement of existing local records; retain a recovery copy.
- Keep conflict guards, generation decisions, authenticated encryption, and limited `drive.file` authorization.
- Use dedicated API route folders and the existing autoload structure.
- Keep private credentials outside source, backups, logs, and synchronization payloads.
- Preserve unrelated workspace changes. Do not enroll personal data during verification.

## Review Focus

- Incomplete or ambiguous listings must never imply that no dataset exists.
- Simultaneous or interrupted creation must retain keys and records and report duplicate reservations.
- Account changes after a preview must not publish or apply data under another Google account.
- Legacy desktop datasets without discovery markers must retain their identities and keys.
- Cancelled setup, wrong keys, and stale replacement previews must preserve current financial records.

## Task 1: Drive discovery transport

**Files:** `packages/sync/src/drive.ts`, new `packages/sync/src/discovery.ts`, `tests/drive-transport.test.ts`, new `tests/sync-discovery.test.ts`.

**Interfaces:** Add `findFolders(): Promise<DriveFile[]>`, `accountId(): Promise<string>`, and optional dataset metadata to `createFolder(id, name, datasetId?)`. Export `discoverDataset(drive, webClientId): Promise<Connection | null>`.

- [x] Write and run failing tests for paginated folder discovery, incomplete listings, stable Google identity, folder retry binding, legacy envelope discovery, ambiguous datasets, malformed markers, and incomplete reservations.
- [x] Implement bounded discovery. Use folder metadata for new datasets and generation envelope headers for legacy datasets. Treat discovery metadata as untrusted until authenticated download succeeds.
- [x] Run `node --test tests/drive-transport.test.ts tests/sync-discovery.test.ts`; require zero failures.

## Task 2: Coordinated setup and desktop API

**Files:** `packages/sync/src/coordinator.ts`, `packages/sync/src/remote.ts`, `packages/sync/src/presentation.ts`, `apps/api/src/sync/desktop.ts`, `apps/api/src/sync/routes.ts`, affected route folders, `tests/sync-coordinator.test.ts`, `tests/sync-api.test.ts`.

**Interfaces:** Add `startSync()` returning `{action: 'synced', status}`, `{action: 'create', token, secret, connection}`, or `{action: 'unlock'}`. Add `previewDiscoveredJoin(secret)` returning the existing join preview. `/api/sync/now` starts that flow; `/api/sync/join/preview` accepts only `{secret}`. Keep confirmation and recovery interfaces.

- [x] Write and run failing tests for first creation, discovery without exported metadata, replacement preview, repeated sync, missing datasets, changed accounts, stale creation, creation races, and unchanged desktop identity/key.
- [x] Bind Google account identity locally, validate it across previews and network operations, and recheck discovery before publication and after creation.
- [x] Keep setup transitions serialized; reuse current enrollment/join validation and durable upload retry behavior.
- [x] Remove the redundant connection endpoint and separate enrollment-preview endpoint. Keep a dedicated folder for every retained application route.
- [x] Run focused coordinator, API, authorization, generation, and recovery checks; require zero failures.

## Task 3: Desktop and Android interfaces

**Files:** `apps/web/src/Sync.tsx`, `apps/mobile/src/screens/Sync.tsx`, `apps/mobile/src/sync/runtime.ts`, Android public OAuth build configuration, `scripts/build-android.mjs`, relevant UI checks.

**Interfaces:** Both interfaces consume Task 2's start result. Android exposes `startSync`, `previewDiscoveredJoin`, and enrollment confirmation through the existing exchange guard. Provide the public web client ID through build configuration, never a client secret.

- [x] Add failing behavior checks for login-first setup, manual creation, unlock, nonempty replacement confirmation, and empty-device connection.
- [x] Remove connection-file import/export, copied JSON, and separate enrollment controls. Show only the setup prompt required by the current action.
- [x] Let an empty device confirm a validated join automatically. Keep explicit replacement confirmation for existing records.
- [x] Preserve conflict resolution, key restoration, generation decisions, and recovery export.
- [x] Verify desktop rendering and Android typecheck/bundle. Build the signed APK with existing credentials when available.

## Task 4: Cleanup, documentation, and final verification

**Files:** `packages/sync/src/crypto.ts`, `tests/sync-retry.test.ts`, setup documentation, this plan, implementation report.

- [x] Remove the test-only `openCollection` helper and its isolated test; retain live downloader duplicate-byte protection and its checks.
- [x] Update setup documentation to describe the implemented flow, compatibility scope, and remaining physical-device checks.
- [x] Run `pnpm test`, `pnpm typecheck`, `pnpm mobile:typecheck`, `pnpm build`, `pnpm mobile:bundle`, relevant Playwright checks, and `git diff --check`.
- [x] Obtain a fresh review of the final change, address material findings, and rerun affected checks.
- [x] Report concrete results and physical-device limitations. No automatic push, merge, or personal enrollment.

## Execution record

- The user approved the written design and requested implementation in the current session.
- Work is on `codex/drive-sync-simplification` in the current checkout to retain the private desktop and Android build configuration. Unrelated `.gitignore` and `skills-lock.json` changes remain outside scope.
- Each successful commit, if any, must be followed immediately by `tokensave sync` before further work.

- Verified coordinator recovery regressions: canceled provisional accounts, retained accounts after join/replacement, unmarked interrupted desktop enrollment, and account changes before replacement. Each regression failed before its fix.
- Fresh review found and fixed Android empty-join confirmation plus the three coordinator recovery findings. No material finding remains deferred.
- Final Node/API suite: 369 passed, 0 failed. Desktop Sync browser suite: 10 passed, 0 failed. Root and Android typechecks, web production build, and Android bundle passed.
- Signed Android APK and isolated-emulator initial Sync screen inspection passed. Live Google authorization on the normal physical phone remains an owner check. Delivery evidence is in `docs/superpowers/reports/2026-12-01-drive-sync-simplification.md`.
