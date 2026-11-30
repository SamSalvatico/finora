# Encrypted Drive Synchronization Implementation Plan

> **For agentic workers:** Use executing-plans inline. A fresh reviewer checks the delivered foundation. Do not activate financial synchronization before the live authorization gate.

**Goal:** Deliver the verified Drive foundation and owner setup path, then connect synchronization to financial data after the required external gate passes.

**Architecture:** A new platform-neutral `packages/sync` owns batch validation, ancestry, merge, encrypted envelopes and immutable Drive transport. Node and Expo provide platform cryptography/authorization. Verification commands and a separate native probe use fictional data only.

**Tech Stack:** Existing Node 26/pnpm12/Expo58/TypeScript. Node WebCrypto and Expo Crypto AES-GCM. Android Credential Manager through react-native-nitro-google-signin. No desktop dependency upgrades.

**Spec:** `docs/superpowers/specs/2026-11-30-drive-sync.md`; existing Android design and ADR0012.

## Global constraints

- Work on codex/drive-sync from b6df233. Do not push or merge.
- EODHD work is deferred. Do not change its behavior.
- Preserve all20portable tables and exact financial validation.
- Encryption, OAuth and provider secrets remain outside portable financial records and git.
- Use drive.file, one Google Cloud project and separate native/desktop clients.
- Synchronization uses immutable batches and ancestry, never timestamp winners or a mutable shared financial file.
- Conflicts preserve viewing and reject ordinary financial mutations until validated resolution, including after restart.
- The owner has no Cloud/OAuth project yet. Complete independent work and prepare the setup wizard. Record the live gate as unperformed until it actually runs.
- Immediately sync TokenSave after every successful commit.

## Review focus

1. Incomplete listings or missing parents must never produce an apparently valid partial merge.
2. A resolution must cite all observed ancestry; concurrent resolutions must still conflict.
3. Uncertain uploads must retry one immutable object rather than duplicate or overwrite financial content.
4. AAD, keys, credentials and recovery secrets must remain correctly separated across platforms.
5. The probe must not open personal databases or expose a functional financial Sync button before live verification.

## Task1: Protocol, branch and baseline

Files: this plan, protocol spec, setup guide.

- [x] Read existing decisions and current clean branch. Record the user's priority and missing Google setup.
- [x] Research primary OAuth, scopes, pagination, ID generation and native AES APIs.
- [ ] Run pnpm test/typecheck baseline. Expected247pass and exit0.
- [ ] Commit the concrete spec and plan; immediately run tokensave sync.

## Task2: Shared batches, encryption and merge

Files: packages/sync/package.json, src/protocol.ts, src/crypto.ts, src/merge.ts, src/node-crypto.ts; tests/sync-protocol.test.ts.

Interfaces: validateBatch(raw):Batch; makeBatch(identity,parents,changes):Batch; reconcile(base,batches,validate):MergeResult. Crypto adapter uses AES256GCM and ciphertext||16-byte tag. seal/open authenticate identities.

- [ ] Write failing tests for identity validation, full-key changes, independent edits, conflicting whole records, deletion markers, concurrent resolutions, incomplete ancestry, cycles and invalid combined financial histories.
- [ ] Implement canonical content IDs and bounded schema validation. A record uses its table primary key, not a display label.
- [ ] Implement complete causal reconciliation without mutating its inputs. Validate the candidate with the existing full backup validator.
- [ ] Write failing encryption tests for wrong key, altered identities, truncation and malformed format. Implement NodeWebCrypto adapter and portable envelope.
- [ ] Verify the complete fictional desktop fixture retains every table and review version through reconciliation.
- [ ] Run focused tests and full regression suite. Commit and sync.

## Task3: Immutable Drive transport and desktop authorization probe

Files: packages/sync/src/drive.ts; scripts/drive-probe.mjs; tests/drive-transport.test.ts, tests/drive-oauth.test.ts; scripts/lib/drive-oauth.mjs.

Interfaces: createDrive(getToken,fetch).list(folderId), allocateId(), createImmutable(id,folderId,name,content), read(id). All requests have bounded deadlines through body consumption.

- [ ] Write failing transport tests for pagination, empty next pages, incompleteSearch, repeated tokens,401,409retry and changed remote bytes/folder.
- [ ] Implement generated-ID immutable creation and verified retry. Never patch/overwrite existing batch bytes.
- [ ] Implement desktop loopback OAuth with PKCE/state/callback constraints. Test the callback with a local fake provider; no credentials in test output.
- [ ] Create init/verify probe commands. Keep tokens in RAM, refresh them, and use a separate fictional challenge folder. Persist only the owner's ignored probe descriptor with its test key and remote IDs.
- [ ] Run focused/full tests and type checks. Commit and sync.

## Task4: Android native verification and owner setup

Files: apps/mobile/src/drive-probe.tsx, src/drive-crypto.ts; app.json/index.ts/package.json; scripts/build-android.mjs; scripts/setup-google-drive.sh; docs/drive-sync-setup.md.

- [ ] Use Impeccable for the separate native probe screen, with explicit test-only purpose, setup errors, cancellation and no financial database access.
- [ ] Implement Expo AES adapter. Read a deterministic Node-encrypted fixture, decrypt on Android, encrypt the reply and validate it on Node. Verify SecureStore round trip with test-only keys.
- [ ] Add native CredentialManager authorization using explicit web client ID; build a separate .driveprobe APK and retain the personal signing key.
- [ ] Implement choosing the desktop probe descriptor, reading/decrypting challenge and writing encrypted reply to the same folder. Do not store OAuth tokens in JSON.
- [ ] Prepare the setup wizard from the shipped wizard template. Capture Cloud project ID, desktop client ID/secret, Android web client ID; write only ignored private files. Show actual SHA1 and application IDs.
- [ ] Check wizard syntax, native compilation, Android cryptography, type checks, regressions and ordinary mobile bundle isolation. Commit and sync.

## Task5: Live gate and product integration

Requires owner Google setup and consent. These steps remain unperformed until observable evidence exists.

- [ ] Owner creates Cloud project/clients and runs desktop probe init.
- [ ] Owner runs phone probe with the same Google account; desktop verifies reply. Test token refresh/cancel/revoke.
- [ ] Verify desktop OS keychain and native secure key storage before financial onboarding.
- [ ] Add durable SQLite journal/outbox/inbox, migrations and transactional capture.
- [ ] Add validated atomic remote apply without manual-restore semantics.
- [ ] Persist/enforce financial read-only conflicts, complete-record resolution and stale-frontier guards in both apps.
- [ ] Add desktop-first enrollment, recovery-secret confirmation, existing-data recovery copies, generation replacement/rejoin and concurrent reset handling.
- [ ] Add Sync now, accurate status and conflict UI to both apps using Impeccable.
- [ ] Verify all protocol failure cases and desktop/mobile regressions. Produce final APK, review, commit and sync.

## Execution record

Append actual results and external gates here. A tested foundation is not a completed financial synchronization feature.
