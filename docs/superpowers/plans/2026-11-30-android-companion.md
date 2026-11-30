# Android Companion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans to implement the current stage task by task. Later stages require their own detailed plans after the listed verification gates.

**Goal:** Prepare clean pnpm workspace modules, then deliver a personal offline Android app and encrypted multi-device synchronization.

**Architecture:** Separate web and API apps from shared financial rules and data code. Preserve desktop behavior during the move. Build the Expo app next and add synchronization only after its transport, encryption, and recovery protocol have been verified.

**Tech Stack:** Node >=26.13.0, pnpm 12.18.0, existing React/Vite/Fastify/better-sqlite3 dependencies; React Native, Expo, and expo-sqlite in the later mobile stage.

**Spec:** [Android companion design](../../android-companion-design.md)

## Global constraints

- Personal Pixel 8 Pro running Android 17; manual APK installation.
- Preserve JSON backup compatibility and all desktop-only records and evidence.
- All mobile financial reads and edits work offline; fetching prices and synchronization require a connection.
- Use pnpm workspaces, one root lockfile, and workspace:* local dependencies.
- Preserve Fastify autoload plugins and dedicated route folders under apps/api/src.
- Keep domain free of React, Fastify, SQLite, and platform APIs.
- Conflicts permit viewing but block ordinary financial mutations until validated resolution, including after restart.
- Do not implement mobile or synchronization during the folder/package-manager stage.

## Review focus

1. Existing data and local configuration must remain accessible after moving the executable and changing command working directories.
2. SQL migrations and crash-recovery subprocesses must resolve from installed workspace packages.
3. Production static serving and development proxying must work after moving the Vite root.
4. Native and peer dependencies must work with pnpm's isolated dependency layout and a frozen lockfile.
5. Package imports must not expose Node data dependencies to domain or the web bundle.

## Current stage: folders and package manager

Execute inline as requested. Work on codex/pnpm-workspaces in the current checkout; preserve the discussion documents. Existing tests are the regression gate for this mechanical refactor. Add focused checks for workspace ownership and runtime paths rather than duplicating financial tests. Do not upgrade application dependencies.

### Task 1: Define package ownership and preserve the baseline

**Files:** root package.json, pnpm-workspace.yaml; package manifests under apps/web, apps/api, packages/domain, packages/data; this plan.

**Interfaces:** Root commands remain dev, typecheck, build, start, test, test:e2e. Local packages use the @financial-life scope and explicit exported subpaths.

- [x] Run existing tests and type checking: 227 tests passed; type checking passed.
- [x] Import the npm lockfile with pnpm before replacing dependency ownership.
- [x] Pin pnpm 12.18.0, retain exact direct dependency versions, and declare dependencies in the package that imports them.
- [x] Keep root tooling and cross-package integration tests at the root. Keep web tooling in apps/web.

### Task 2: Move existing code and repair runtime paths

**Files:** client/* -> apps/web/src/*; index.html and vite.config.ts -> apps/web/; shared/* -> packages/domain/src/* except backup contracts -> packages/data/src/backups.ts; server/finance.ts and server/eodhd-spacing.ts -> packages/domain/src/; API composition, environment and route helpers -> apps/api/src/; database and persistence modules -> packages/data/src/node/; SQL migrations -> packages/data/migrations/; provider integration -> apps/api/src/services/eodhd.ts.

**Interfaces:** @financial-life/domain/<module> exports platform-neutral TypeScript; @financial-life/data/backups exports portable backup contracts; @financial-life/data/node/<module> exports the existing Node data implementation; @financial-life/data/migrations/<file> exposes unchanged SQL assets. App-local imports remain relative.

- [x] Rewrite source, test, dynamic-import and subprocess references to the new exported package paths.
- [x] Keep the data implementation explicitly Node-only in this stage. Extracting a portable database interface and the Expo driver belongs to stage two; do not present this move as completing mobile compatibility.
- [x] Preserve root data/financial-life.sqlite and root .env UI configuration. Move the API sample to apps/api/.env.sample and preserve existing ignored server/.env configuration without printing secrets. Define a compatibility path for the legacy API configuration.
- [x] Resolve static assets and default database paths from the repository root rather than the command working directory. Resolve migrations through package exports and autoload directories relative to apps/api/src/app.ts.
- [x] Update scripts/dev.mjs, Playwright startup, TypeScript configuration, README and current dependency documentation.
- [x] Defer apps/mobile and packages/sync until they contain actual implementations; document their planned ownership without installing Expo or creating empty runtime packages.

### Task 3: Install and verify the workspace

**Files:** pnpm-lock.yaml, root and workspace manifests/configuration, tests/workspaces.test.ts, affected existing tests.

**Interfaces:** pnpm install --frozen-lockfile, pnpm typecheck, pnpm test, pnpm build, pnpm test:e2e, pnpm dev, pnpm start; pnpm --filter @financial-life/api start and pnpm --filter @financial-life/web build.

- [x] Add a focused regression check for dependency ownership and package imports; confirm it fails before the workspace exists and passes afterward.
- [x] Permit only required dependency build scripts. Replace package-lock.json with the pnpm lockfile and verify frozen installation.
- [x] Run type checking and all Node/API tests, including migration reopening and interrupted backup restore subprocesses.
- [x] Build the production UI and run the browser suite against a temporary database.
- [x] Verify API startup from its package directory and root, static serving, default path resolution, environment precedence, and development startup/proxying.
- [x] Review the complete change with a fresh reviewer and fix material regressions.
- [x] Check whitespace, update this plan with results, and leave the branch reviewable. If committing, run tokensave sync immediately after every successful commit before any further work.

## Later stage: offline Android app

Write a separate detailed implementation plan after the workspace stage passes.

1. Verify Expo/native library versions, local APK builds, Android 17 behavior, and SQLite driver differences. Do not upgrade the desktop React version just to align it with Expo.
2. Extract shared storage interfaces and financial operations from Node-only modules, preserving migrations and validation. Add the Expo SQLite adapter and prove identical financial outcomes and complete backup round trips across both drivers.
3. Create apps/mobile with the agreed overview, account/instrument maintenance, cash snapshots, and buy/sell transaction operations. Verify offline persistence, validation, cancellation, deletion dependencies, interruption recovery, and visible price dates.
4. Add explicit JSON export and validated replacement restore with recovery copies, retaining all desktop-only records and evidence.
5. Add device-local provider credential configuration, direct quote fetching, review, and save. Verify failure handling without a running desktop.
6. Install and exercise the APK on the target phone before declaring this stage usable.

## Later stage: encrypted Drive synchronization

Write a separate protocol specification and detailed implementation plan after focused technical verification.

1. Verify Android native authorization and desktop loopback authorization access the same app-created files using limited Drive permissions. Verify signing configuration and token renewal/revocation. Use an Expo development build for native checks.
2. Select and verify maintained authenticated encryption and secure storage on both platforms. Generate a recovery secret, confirm separate storage, and test replacement-device recovery. Define key rotation and device-loss recovery before release.
3. Specify dataset/device/generation identities, record ancestry, deletion markers, transactional change capture, stable batch identities, batch completeness checks, duplicate retries, file discovery, and concurrent resolution. Use separate encrypted batches without relying on conditional replacement of a shared file. Retain history initially without automatic pruning.
4. Implement desktop-first onboarding of one dataset and explicit choices with recovery copies for already populated devices. Preserve desktop-only records; refuse incompatible formats.
5. Implement independent-change merging and whole-record manual conflict resolution in both apps, including dependency and financial-history validation. Keep financial views readable while blocking ordinary mutations during conflicts; enforce and persist that restriction beyond UI controls.
6. Implement explicit publication of restored backups through new generations. Retain other devices' local records and require explicit rejoining; detect concurrent resets.
7. Verify simultaneous uploads, partial listings, interrupted writes, retries, offline changes, edit/edit and delete/edit conflicts, concurrent resolutions, rejected financial histories, version mismatch, restart behavior, authorization loss, secret recovery, and full-dataset preservation.

## Execution record

- User authorized writing this plan and immediately executing folder and package-manager rework.
- Baseline: Node 26.13.0, pnpm 12.18.0; 227 Node/API tests and type checking passed.
- Ruling: retain existing Node persistence behind explicit node subpaths during the mechanical move. Mobile driver extraction is a separate stage, so financial logic is not rewritten while runtime paths change.
- Ruling: work on a feature branch in the current checkout, preserving the existing discussion files and local configuration.

- Workspace checks: 229 Node/API tests, type checking, production build, clean frozen installation, and development startup/proxy smoke passed. All original application dependency versions and all 13 SQL migration contents are unchanged.
- The workspace export/path tests failed before implementation and passed afterward. The first post-move suite exposed the backup metadata path; correcting that relative path restored the full suite.

- Task 1: complete — pnpm lockfile imported, exact dependency graph preserved, manifests assigned to four workspaces.
- Task 2: complete — existing apps and shared modules moved; default database/UI paths and legacy API configuration preserved.
- Task 3: complete — clean frozen installation, type checking, all 229 Node/API tests, production build, all 98 browser workflows, and development startup/proxy smoke passed.
- Independent review found no critical or important regressions. Documentation findings were fixed. External migration fixtures now use package exports; the complete Node suite and type checking passed again after that test update. No review findings remain deferred.
- tokensave registered the feature branch and successfully synchronized the moved source graph. No commit, push, or merge was performed.
