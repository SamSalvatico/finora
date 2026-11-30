# Encrypted Drive Synchronization Implementation Plan

> **For agentic workers:** Use executing-plans inline. A fresh reviewer checks the delivered foundation. Do not activate financial synchronization before the live authorization gate.

**Goal:** Deliver the verified Drive foundation and owner setup path, then connect synchronization to financial data after the required external gate passes.

**Architecture:** A new platform-neutral `packages/sync` owns batch validation, ancestry, merge, encrypted envelopes and immutable Drive transport. Node and Expo provide platform cryptography/authorization. Verification commands and a separate native probe use fictional data only.

**Tech Stack:** Existing Node 26 / pnpm 12 / Expo 58/TypeScript. Node WebCrypto and Expo Crypto AES-GCM. Android Credential Manager through react-native-nitro-google-signin. No desktop dependency upgrades.

**Spec:** `docs/superpowers/specs/2026-11-30-drive-sync.md`; existing Android design and ADR 0012.

## Global constraints

- Work on codex/drive-sync from b6df233. Do not push or merge.
- EODHD work is deferred. Do not change its behavior.
- Preserve all 20portable tables and exact financial validation.
- Encryption, OAuth and provider secrets remain outside portable financial records and git.
- Use drive.file, one Google Cloud project and separate native/desktop clients.
- Synchronization uses immutable batches and ancestry, never timestamp winners or a mutable shared financial file.
- Conflicts preserve viewing and reject ordinary financial mutations until validated resolution, including after restart.
- The owner has configured Cloud/OAuth clients and initialized the desktop challenge. Record the complete live gate as unperformed until the phone reply and desktop verification succeed.
- Immediately sync TokenSave after every successful commit.

## Review focus

1. Incomplete listings or missing parents must never produce an apparently valid partial merge.
2. A resolution must cite all observed ancestry; concurrent resolutions must still conflict.
3. Uncertain uploads must retry one immutable object rather than duplicate or overwrite financial content.
4. AAD, keys, credentials and recovery secrets must remain correctly separated across platforms.
5. The probe must not open personal databases or expose a functional financial Sync button before live verification.

## Task 1: Protocol, branch and baseline

Files: this plan, protocol spec, setup guide.

- [x] Read existing decisions and current clean branch. Record the user's priority and missing Google setup.
- [x] Research primary OAuth, scopes, pagination, ID generation and native AES APIs.
- [x] Run pnpm test/typecheck baseline. Expected 247 pass and exit 0.
- [x] Commit the concrete spec and plan; immediately run tokensave sync.

## Task 2: Shared batches, encryption and merge

Files: packages/sync/package.json, src/protocol.ts, src/crypto.ts, src/merge.ts, src/node-crypto.ts; tests/sync-protocol.test.ts.

Interfaces: validateBatch(raw):Batch; makeBatch(identity,parents,changes):Batch; reconcile(base,batches,validate):MergeResult. Crypto adapter uses AES-256-GCM and ciphertext||16-byte tag. seal/open authenticate identities.

- [x] Write failing tests for identity validation, full-key changes, independent edits, conflicting whole records, deletion markers, concurrent resolutions, incomplete ancestry, cycles and invalid combined financial histories.
- [x] Implement canonical content IDs and bounded schema validation. A record uses its table primary key, not a display label.
- [x] Implement complete causal reconciliation without mutating its inputs. Validate the candidate with the existing full backup validator.
- [x] Write failing encryption tests for wrong key, altered identities, truncation and malformed format. Implement Node WebCrypto adapter and portable envelope.
- [x] Verify the complete fictional desktop fixture retains every table and review version through reconciliation.
- [x] Run focused tests and the full regression suite. Include this task in the foundation commit and sync.

## Task 3: Immutable Drive transport and desktop authorization probe

Files: packages/sync/src/drive.ts; scripts/drive-probe.mjs; tests/drive-transport.test.ts, tests/drive-oauth.test.ts; scripts/lib/drive-oauth.mjs.

Interfaces: createDrive(getToken,fetch).list(folderId), allocateId(), createImmutable(id,folderId,name,content), read(id). All requests have bounded deadlines through body consumption.

- [x] Write failing transport tests for pagination, empty next pages, incompleteSearch, repeated tokens, 401, 409 retry and changed remote bytes/folder.
- [x] Implement generated-ID immutable creation and verified retry. Never patch/overwrite existing batch bytes.
- [x] Implement desktop loopback OAuth with PKCE/state/callback constraints. Test the callback with a local fake provider; no credentials in test output.
- [x] Create init/verify probe commands. Keep tokens in RAM, refresh them, and use a separate fictional challenge folder. Persist only the owner's ignored probe descriptor with its test key and remote IDs.
- [x] Run focused/full tests and type checks. Include this task in the foundation commit and sync.

## Task 4: Android native verification and owner setup

Files: apps/mobile/src/drive-probe.tsx, src/drive-crypto.ts; app.json/index.ts/package.json; scripts/build-android.mjs; scripts/setup-google-drive.sh; docs/drive-sync-setup.md.

- [x] Use Impeccable for the separate native probe screen, with explicit test-only purpose, setup errors, cancellation and no financial database access.
- [x] Implement Expo AES adapter. Read a deterministic Node-encrypted fixture, decrypt on Android, encrypt the reply and validate it on Node. Verify SecureStore round trip with test-only keys.
- [x] Add native Credential Manager authorization using explicit web client ID; build a separate .driveprobe APK and retain the personal signing key.
- [x] Implement choosing the desktop probe descriptor, reading/decrypting challenge and writing encrypted reply to the same folder. Do not store OAuth tokens in JSON.
- [x] Prepare the setup wizard from the shipped wizard template. Capture Cloud project ID, desktop client ID/secret, Android web client ID; write only ignored private files. Show actual SHA1 and application IDs.
- [x] Check wizard syntax, native compilation, Android cryptography, type checks, regressions and ordinary mobile bundle isolation.

## Task 5: Live gate and product integration

Requires owner Google setup and consent. These steps remain unperformed until observable evidence exists.

- [x] Owner creates Cloud project/clients and runs desktop probe init.
- [x] Owner runs phone probe with the same Google account; desktop verifies reply and token refresh.
- [x] Owner tests sign-in cancellation and grant revocation/reconnection.
- [ ] Verify desktop OS keychain and native secure key storage before financial onboarding.
- [ ] Add durable SQLite journal/outbox/inbox, migrations and transactional capture.
- [ ] Add validated atomic remote apply without manual-restore semantics.
- [ ] Persist/enforce financial read-only conflicts, complete-record resolution and stale-frontier guards in both apps.
- [ ] Add desktop-first enrollment, recovery-secret confirmation, existing-data recovery copies, generation replacement/rejoin and concurrent reset handling.
- [ ] Add Sync now, accurate status and conflict UI to both apps using Impeccable.
- [ ] Verify all protocol failure cases and desktop/mobile regressions. Produce final APK, review, commit and sync.

## Execution record

The user tested the offline app and moved Drive ahead of EODHD. At the foundation stage, the owner had no Google Cloud project and requested setup steps. No Google account or Cloud project was changed automatically. The owner has since configured the clients and initialized the desktop challenge.

- Created `codex/drive-sync` from `b6df233`; main remains unchanged. Registered the branch with TokenSave.
- Committed the plan/specification as `c0a0683`. The immediate TokenSave sync succeeded.
- Baseline: 247 Node/API tests and both type checks passed.
- Foundation: 272 Node/API tests passed after the final review corrections and formatting. The 25 new tests cover complete-record merge, all 20 retained tables, conflicting edits/deletions/resolutions, incomplete ancestry, invalid combined histories, AES-GCM tampering, immutable retry, bounded download, OAuth callback validation, limited scopes and build variants.
- Root/mobile type checks, frozen installation, Expo dependency compatibility and production web build passed. All 98 Chromium workflows passed.
- The OAuth callback tests need loopback permission. An unelevated rerun failed with `listen EPERM`; the rerun with loopback permission passed. This was an execution restriction, not a code failure.
- Wizard syntax passed. ShellCheck passed with SC1087 and SC2329 excluded for the unchanged stock wizard library. The library matches the shipped skill template. Missing OAuth configuration gives the setup command without opening a browser.
- Native encryption passed on the Android 16 / API 36 ARM64 emulator. Android decrypted the Node fixture. Node decrypted the Android result and matched the complete Unicode fixture. SecureStore retained the disposable test key across force-stop/restart.
- The probe source map contains its own entry and excludes the financial App, storage and Expo SQLite adapter. Its signed application ID is `app.financiallife.companion.driveprobe`.
- Impeccable review: **Ship the verification probe**. Light theme and dark theme with 1.5× text passed. Calm Ledger/Material 3 fidelity, layout, system bars, purpose and action order passed. Earlier protocol, OAuth, retry and build findings were resolved.
- Normal APK regression build passed after switching from the probe. Its source map includes the financial App and excludes both verification entries. The normal APK also opened its financial Overview on the emulator. The pre-existing offline APK and checksum were retained as found; the separate probe artifact is SHA-256 `9030008adf9b02c79066805383cf7596bf36609c90276437314ec5eeca60a9d0`.
- Native file-picker cancellation returned without selecting a descriptor. An invalid fictional descriptor displayed its full error, kept file selection available and left Drive sign-in disabled. The additional Impeccable error-state review passed overlap, readability and recovery.
- The connected Pixel reports Android 17 / API 37. No probe installation, consent or financial-data operation was performed on that phone.

The complete live Google gate and financial product integration remain pending. The post-setup record below tracks partial authorization progress. A tested foundation is not a completed financial synchronization feature.

### Post-setup corrections

- Desktop Google token exchange rejected the saved credentials with HTTP 401 `invalid_client`. Commit `b71ebf2` added safe stage/status/error diagnostics and credential correction steps. TokenSave sync succeeded immediately.
- The owner then reached Android reply retention after reading/decrypting the desktop challenge. The old probe did not await Expo 58's asynchronous file write and rename.
- A delayed native-file regression test reproduced the exact pending-reply error. Awaiting both operations corrected the race. The same missing await was corrected in JSON export and the native verification export/interruption marker.
- Probe-only legacy recovery preserves malformed files. It reuses validated remote bytes or requires HTTP 404 before creating a fresh reply. Network/authentication failures retain the original file. A stable quarantine marker preserves interrupted repair state.
- All 277 Node/API tests and both type checks passed. Native emulator checks passed actual file write/read, exact encrypted bytes after force-stop/restart, and empty-file quarantine/recovery.
- The signed replacement APK built successfully and retained the signing certificate. APK SHA-256: `bf253a51ccce84b94500f728605897d67c741b17f32449173a648b5b87d78911`. It excludes the financial app/storage entry.
- Installed the replacement probe as an upgrade on the connected Pixel. Its native file, empty-file recovery, encryption and SecureStore checks passed. Exact encrypted bytes survived force-stop and restart on Android 17. No Google sign-in was automated and the financial app was not changed.
- Code review approved the fix. Impeccable verdict: **Ship the updated Local checks status**. Both themes and 1.5× dark text passed.
- Live desktop verification remains pending the owner's phone retry. No full synchronization success is claimed.

### Successful exchange checkpoint

- The owner confirmed that the phone retry and desktop verification worked. The local evidence is dated `2026-11-30T13:22:43.264Z` and matches every current descriptor identity. It confirms `drive.file`, cross-client access, native/Node encryption and desktop refresh. No descriptor identities, credentials or secrets were copied into this document.
- The owner explicitly confirmed that cancellation and revocation/reconnection were not tested. These checks remain pending; the setup guide now gives the remaining steps for the existing probe.
- A disposable macOS Keychain item was written through the secure interactive password prompt, read back in process memory and deleted. The value was absent from command arguments and tool output. All three operations passed. Production key-storage adapters remain pending.
- Financial onboarding and product synchronization remain inactive. The journal/outbox/inbox, guarded remote apply, conflict interface and generation handling still require implementation after the verification gates.

- Owner follow-up: cancellation and revocation/reconnection worked. The authorization checks are complete. Financial integration proceeds under `2026-11-30-drive-product.md`; production enrollment remains inactive until implemented and verified.
