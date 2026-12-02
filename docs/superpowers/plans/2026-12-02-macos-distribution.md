# macOS Distribution Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an unsigned Apple Silicon macOS app that runs the existing local web application without recipient developer tools.

**Architecture:** A native AppKit launcher owns a bundled Node child process and opens the default browser after that child reports readiness. Selected API, shared package, OAuth helper, and built web resources retain their existing filesystem structure. Writable financial data stays in per-user Application Support.

**Tech Stack:** Swift/AppKit/Foundation, Node 26.13 arm64, existing Fastify and better-sqlite3 dependencies, Node test runner, macOS ditto.

**Spec:** [Accepted ADR 0014](../../adr/0014-macos-local-app-distribution.md)

## Global Constraints

- Apple Silicon only; candidate minimum macOS 13.5.
- Unsigned and unnotarized pilot; direct ZIP delivery and replacement updates.
- No Node, pnpm, terminal, or separate developer-tool installation for recipients.
- Browser UI; loopback server; closing the tab leaves the server running; Quit waits for safe shutdown.
- Preserve existing financial validation, backup, restore, sync encryption, and Keychain identities.
- Google Drive is optional. Include only explicitly selected OAuth application configuration; never package personal data, tokens, or recovery secrets.
- External Testing and its seven-day sign-in renewal are accepted. Actual Google project configuration is an owner release check.
- Simplified EODHD setup and automatic updates are deferred.
- Keep Fastify autoload plugins and dedicated application route folders.
- Work on `codex/macos-distribution` in the current checkout, as requested. Execute inline; the user explicitly requested implementation after approving the design.

## Review Focus

- The archive must run after extraction away from the checkout with no external workspace links or developer tools.
- Quit or unexpected launcher exit must close the owned server without terminating an unrelated process or discarding financial state.
- Duplicate launches and occupied ports must not open another application's service or start competing database owners.
- App replacement must preserve data and Keychain identity; startup failure must leave recoverable state.
- Explicit OAuth configuration must exclude unrelated local credentials, and inherited development environment must not redirect packaged storage.

---

### Task 1: Server lifecycle for a launcher

**Files:**
- Modify: `apps/api/src/index.ts`
- Test: `tests/desktop-runtime.test.ts`

**Interfaces:**
- Consumes: existing `buildApp`, `openDatabase`, and current runtime paths.
- Produces: `FINANCIAL_LIFE_LAUNCHER=1` enables shutdown when the launcher's stdin pipe closes. The owned stdout line `Financial Life: http://127.0.0.1:<port>` confirms successful listening. SIGTERM remains the normal graceful shutdown operation.

- [ ] Write subprocess tests for successful readiness, persistent SQLite data across restart, stdin closure, and occupied-port failure without readiness.
- [ ] Run `node --test tests/desktop-runtime.test.ts`; confirm launcher-disconnect test fails against existing startup.
- [ ] Add idempotent shutdown for signals and launcher disconnect. Report the actual listening address.
- [ ] Run focused tests and `pnpm typecheck`; expect success. Run the existing suite before committing.
- [ ] Commit this task with the accepted ADR and plan; immediately run `tokensave sync`.

### Task 2: Self-contained production resources

**Files:**
- Create: `scripts/lib/macos-package.mjs`
- Create: `scripts/lib/macos-package.d.mts`
- Modify: `apps/api/src/sync/desktop.ts`
- Modify: `scripts/lib/drive-oauth.mjs`
- Test: `tests/macos-package.test.ts`
- Test: `tests/drive-oauth.test.ts`

**Interfaces:**
- Consumes: existing workspace manifests and installed API production dependencies.
- Produces: `copyApplication(sourceRoot, destinationRoot, { oauthConfigurationPath? })`, which stages an isolated runtime tree. Shared TypeScript packages remain outside `node_modules`; dependency links resolve inside the destination.

- [ ] Write tests that execute the staged API through Fastify inject, verify dependency isolation, reject unsafe copy destinations, and prove that local data and environment files are excluded.
- [ ] Add explicit OAuth configuration tests: retain only `clientId`, `webClientId`, and `clientSecret`; malformed values fail without leaking input. Exercise the missing-config error through a staged app and give recipients a distributor-facing action.
- [ ] Run `node --test tests/macos-package.test.ts`; expect missing packaging behavior to fail.
- [ ] Implement allowlisted resource copies and a production dependency closure using Node filesystem/module APIs. Preserve distinct installed package versions and optional installed dependencies.
- [ ] Run focused tests, including a copied runtime launched with sanitized environment and no checkout links; expect success.
- [ ] Commit and immediately run `tokensave sync`.

### Task 3: Native launcher and distributable archive

**Files:**
- Create: `apps/desktop/ServerProcess.swift`
- Create: `apps/desktop/main.swift`
- Create: `apps/desktop/Info.plist`
- Create: `apps/desktop/Read Me.txt`
- Create: `scripts/package-macos.mjs`
- Create: `tests/macos/ServerProcessTests.swift`
- Create: `tests/macos-launcher.test.ts`
- Modify: `package.json`
- Modify: `README.md`
- Create: `docs/macos-distribution.md`

**Interfaces:**
- Consumes: Task 1 lifecycle and readiness contract, Task 2 `copyApplication`.
- Produces: `pnpm desktop:package -- --oauth-config <file>` builds `dist/macos/Financial-Life-<version>-macos-arm64.zip`. Configuration is optional for local-only builds. The app bundle contains `Contents/MacOS/FinancialLife`, `Contents/Resources/bin/node`, and `Contents/Resources/app`.
- Produces: `ServerProcess` owns the data-directory lock, child process, stdin lifetime pipe, readiness callback, and exit callback. AppKit supplies Open and Quit and duplicate-launch notifications.

- [ ] Write executable Swift harness tests for exclusive ownership, startup success/failure, inherited environment isolation, graceful termination, and launcher-disconnect cleanup. Run through `node --test tests/macos-launcher.test.ts` and confirm failure before implementing the core.
- [ ] Implement the native server owner and AppKit launcher. Use per-user `Library/Application Support/Financial Life`; capture local logs with restricted permissions. Open only after the owned child reports readiness. Wait for child exit on Quit.
- [ ] Implement a macOS arm64 packager: build web assets, validate the Node runtime and system-library dependencies, copy Node and its license, compile the launcher for macOS 13.5, stage selected application resources, and produce a ZIP with ditto. Do not silently include local OAuth configuration.
- [ ] Add `desktop:package` and `desktop:test` commands, plus recipient and distributor instructions. Describe first-launch approval, optional Drive configuration, manual updates, data location, backup/restore, and recovery limits.
- [ ] Build and extract the archive to a separate temporary directory. Test the extracted runtime with a temporary data directory, system-only PATH, no global Node/pnpm, and no credentials. Exercise API/static assets, persistence, duplicate ownership, occupied port, relocation, and graceful shutdown. Verify copied links and native SQLite loading.
- [ ] Run `pnpm test`, `pnpm typecheck`, `pnpm build`, and `pnpm desktop:test`. Record checks that require another physical Mac or Google consent separately.
- [ ] Review the whole branch with one fresh reviewer, fix material findings with regression tests, then commit and immediately run `tokensave sync`.

## Execution record

The design is accepted and implementation is explicitly authorized. Keep task results and any implementation rulings in this plan's ignored execution ledger. Do not publish, push, or change the owner's Google project as part of this implementation.
