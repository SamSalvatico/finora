# Financial Drive sync handoff

## Delivery checkpoint

Tasks 4–5 implementation and automated/emulator verification are complete. The signed financial APK, final test results, review corrections, and remaining owner steps are recorded in [the delivery report](../reports/2026-11-30-drive-product.md). The older checkpoints below are historical. No personal dataset was enrolled.

## Current resume checkpoint after continuation

Task 2 is complete in `b4070f7`. Task 3 is implemented in the subsequent platform integration commit. Resume **Task 4**, using the product plan and executor ledger. The older sections below describe the compaction checkpoint and remain useful history; their statements that Tasks 2–3 are unfinished are superseded here.

- Latest verification: **328/328 Node/API tests**, root/mobile types, and production Android bundle passed.
- A real disposable Keychain write, update, read-back and deletion passed with the production adapter. `scripts/check-sync-keychain.mjs` repeats it without printing values.
- Production code is now in `apps/api/src/sync/` and `apps/mobile/src/sync/`. Desktop status/startup is lazy and needs no Google configuration. Dedicated `/api/sync/*` routes use autoload, origin checks, strict body schemas and no-store responses.
- The API owns one coordinator per active database. Native runtime owns one coordinator per Database object. Validation memory databases remain separate.
- API/native financial entry guards block ordinary writes in conflicts. API and native operation boundaries prevent sync apply from overlapping asynchronous financial writes. Reviews stage derived rows in a rolled-back savepoint; full backup/export remains available.
- Task 2 follow-ups cover edit/delete, real SQLite close/reopen retry for uncertain batch/publication upload, missing unseen parents, unused setup-key cleanup, and conflict precedence over later shared replacements.
- `core.connection(previewToken)` provides only the matching pending join metadata. The native runtime needs this before an unenrolled phone confirms a join.
- No personal dataset was enrolled or synchronized. No financial APK was rebuilt yet. Task 4 must add user interfaces and disabled controls; Task 5 must run final review, complete builds and physical checks.
- The normal Android OAuth registration remains an owner step. Prepare the exact package/certificate instructions before requesting participation. Do not ask to repeat the completed probe checks.

## Resume here

The user requested this file so they can compact context. Implementation stopped at this checkpoint. Continue the authorized Drive work after compaction. Keep EODHD work deferred.

1. Read `AGENTS.md` and check git/TokenSave state before changing files. Stay on `codex/drive-sync`.
2. Read `docs/superpowers/plans/2026-11-30-drive-product.md` and this plan's ledger: `.superpowers/sdd/2026-11-30-drive-product/progress.md`.
3. Resume **Task 2**, using its existing code and tests. Task 1 is complete. Task 2 has substantial uncommitted work; do not recreate it.
4. Finish Task 2 verification and remaining cases, commit it, immediately run `tokensave sync`, then use the executor's `task-done` command. Proceed to Tasks 3–5.
5. The final deliverable is financial sync in both apps and a signed installable APK. The current probe and shared core are not that deliverable.

## User authorization and constraints

- The original offline Android app is implemented. The user tested it on their Pixel 8 Pro, Android 17.
- The user then requested **Drive sync before further EODHD work**. Planning and implementation are authorized. Do not repeat the design interview.
- Use React Native/Expo/TypeScript/SQLite and preserve desktop financial rules. Shared packages cannot import apps or Node modules into mobile code.
- Use Impeccable for mobile and desktop UI decisions. Keep the established Calm Ledger / React Native Paper system.
- Preserve all 20 portable tables, desktop-only records, duplicate review dependencies, and historical review evidence.
- Conflicts keep financial views readable and persistently block ordinary financial writes, imports and quote saves until validated resolution.
- Manual JSON import remains validated atomic replacement with confirmation and recovery. Sync apply has separate semantics.
- Work on the feature branch. The user has not authorized pushing or merging.
- Immediately after **every** successful commit/amend, run `tokensave sync` in this checkout and confirm success.
- Keep secrets out of tool output, git, process arguments, financial backups and synchronization payloads.

## Git and workspace

- Repository: `/Users/samuelesalvatico/Documents/PrivateProjects/financial-life`.
- Branch: `codex/drive-sync`. Main remains `736e46d`.
- Latest implementation commit before this handoff: **`deae880`**. A documentation-only handoff commit may follow it.
- Relevant recent commits:
  - `9a46035`: product integration plan and completed owner authorization checks.
  - `7c243e1`: Task 1 durable journal, immutable queue and SQL conflict guards.
  - `deae880`: format-2 batch identities, encrypted control documents, atomic candidate apply.
  - `c250692`: fixed probe's missing awaits and legacy malformed-reply recovery.
  - `b71ebf2`: safe desktop OAuth diagnostics.
- TokenSave sync succeeded immediately after these commits. Check MCP freshness on resume; uncommitted source is newer than the graph.
- `.impeccable/reference/` is unrelated, pre-existing, untracked material. Preserve it and exclude it from commits.
- The execution workspace is git-ignored. Keep the ledger and existing briefs. `task-2-brief.md` records Task 2 BASE as `7c243e15084300cdc051548dab6eda9f1fc6ab39`.

## External gates are complete

Do not ask the owner to redo the successful probe.

- Google Cloud project/clients exist in ignored `.drive/` configuration.
- Desktop created an encrypted fictional challenge. Android read/decrypted it and uploaded a reply. Desktop verified it through `drive.file`.
- The local verification evidence matched the current descriptor and recorded cross-client access, Node/native encryption and desktop refresh. The last inspected timestamp was `2026-11-30T13:22:43.264Z`.
- The user subsequently confirmed cancellation and grant revocation/reconnection worked.
- Pixel native checks passed AES-GCM, SecureStore, reply-file write/read, exact bytes after force-stop/restart, and empty legacy-file quarantine/recovery.
- A disposable macOS Keychain item passed secure interactive write, read-back and deletion. This verifies primitives; **production secure-storage adapters are not implemented**.
- No personal financial database was enrolled or synchronized. New core tests use isolated SQLite databases, fictional data, a fake Drive and an in-memory vault.

## Source map: committed core

- `packages/sync/src/protocol.ts`: strict batches and canonical IDs. Probe format 1 remains readable. Product format 2 adds `author` and positive `sequence`.
- `local.ts`: operational schema version 2, instance actor/sequence, enrollment state, bounded freezing, immutable queue, upload retention and persistent block state.
- `journal.ts`: generated capture and guard triggers across all 20 portable tables. Captures complete current post-images, key moves and dependency collections. Ignores no-op updates. Journaling is inactive before enrollment.
- `apply.ts`: validates off the active DB, checks a stale token and unfrozen edits, applies all portable rows plus causal state in one transaction, suppresses capture, asserts exact rows, preserves manual recovery and advances the local request epoch.
- `generations.ts`: authenticated generation/publication documents. **The working tree extends this committed version**, described below.
- `crypto.ts`, `node-crypto.ts`, `drive.ts`: existing bounded AES-GCM and immutable Drive foundation. `drive.ts` now also has uncommitted metadata-cache changes.
- Tests committed through `deae880`: local persistence, format-2 identities, control-document authentication and atomic apply failures. Last full suite at that commit: **289 passed**, with root/mobile types passing.

## Important uncommitted work

All of this must be retained through compaction.

New files:

- `packages/sync/src/coordinator.ts`: full shared orchestration, about 860 formatted lines. It needs final review and may benefit from splitting enrollment/replacement flows after correctness is established.
- `graph.ts`: bounded published causal closure and concurrent-resolution detection.
- `remote.ts`: authenticated directory download, ciphertext cache, committed-frontier selection and durable immutable uploads.
- `replica-store.ts`: incoming batch/document retention, recovery archives and controlled replica reset.
- `tests/sync-coordinator.test.ts`: **19 passing integration tests** using fictional data, fake Drive and fake secure storage.

Modified files:

- `generations.ts`: publication documents now include an author. Generation descriptors authenticate their folder ID. This prevents ciphertext identity collisions and silent folder forks.
- `merge.ts`: exact equal complete post-images agree while retaining every causal head; divergent post-images still conflict. This avoids false conflicts from equal review invalidations caused by independent edits.
- `apply.ts`: exports row-order-independent `financialDataEqual`; a different storage order is not a financial change.
- `drive.ts`: lists and validates optional Drive `version` and `md5Checksum`. These are cache-change hints, not conflict winners or authentication.
- `remote.ts` caches only authenticated ciphertext. A changed immutable file is an error. Missing version metadata forces a read. Cached bytes are authenticated again with the current key.
- `tests/sync-apply.test.ts`, `sync-generations.test.ts`, `sync-protocol.test.ts` and the protocol spec reflect these additions.

### Coordinator interface

`createCoordinator({db, crypto, drive, keys, backups, configuration, webClientId})` returns:

- `prepareEnrollment()` / `confirmEnrollment(token, savedSecretSuffix)`.
- `previewJoin(connection, secret)` / `confirmJoin(token, confirmed)`.
- `syncNow()`, `status()`, `connection()`.
- `resolution()` / `resolve(token, completeRecordChanges)`.
- `prepareReplacement('local' | generationId)` / `publishReplacement(token, confirmed)`.
- `cancelSetup(token)`, `restoreKey(secret)`, `recoveryCopies()`, `exportRecovery(id)`.

KeyStore requires `getKey`, `setKey`, **`deleteKey`**. Connection metadata contains `version`, `datasetId`, `folderId`, `webClientId`; it contains no recovery secret.

Enrollment requires separate secret retention confirmation. Join/replacement previews reject changed local/shared data. Existing financial data and pending replica state are archived before confirmed replacement/rejoin. Wrong keys, failed validation and incomplete downloads preserve active data.

Ordinary record conflicts cannot be bypassed by joining another dataset or publishing a replacement. Key recovery and export remain available. A stable conflict kind, rather than transient network status, controls generation decisions. Restart converts an interrupted `syncing` state into a retryable state.

## Protocol decisions to preserve

The executor ledger contains the reasons and costs for these rulings:

1. Product batches include a persistent instance author and sequence. Different devices can otherwise hash identical edits to one batch ID but encrypt them with different nonces.
2. Publish an authenticated immutable frontier marker only after every segmented batch exists. Apply only published causal closure plus this instance's frozen edits.
3. The existing `dataset_generation` table is a **local request epoch**, not the shared sync generation. Accepted remote apply advances that epoch to reject stale forms. Manual restore changes it independently and requires an explicit shared publication/rejoin decision.
4. Exact matching whole post-images agree. All batch identities remain retained. No field merge or timestamp winner is used. Concurrent conflict resolutions still require explicit confirmation, even if their financial values agree.

Further implementation details:

- Generation selection follows authenticated predecessor IDs. Concurrent replacements remain blocked until an explicit successor cites both branches.
- Resolution publication markers distinguish explicit resolutions from ordinary retries. An empty financial change list can explicitly confirm concurrent resolutions when their combined data is already valid.
- Publication previews include the current control-document fingerprint. A shared edit published before confirmation invalidates a replacement preview.
- Batch limits remain 2 MiB UTF-8 and 10,000 changes. Causal closure limits remain 2,048 batches. Current directory scanning has explicit 10,000-file and 256 MiB bounds; excess input fails without truncation.
- Generation descriptors bind their Drive folder. Copying encrypted files into another folder does not silently create a fork.

## Verification at handoff

- Latest focused coordinator run: **19/19 passed**.
- Latest root type check passed.
- Fresh full verification at handoff: **309/309 Node/API tests passed**, with root and mobile type checks passing. Logs: `/tmp/drive-product-handoff-tests.log`, `/tmp/drive-product-handoff-types.log`, `/tmp/drive-product-handoff-mobiletypes.log`.

Regression coverage includes independent edits/evidence retention, whole-record conflicts, oversized segmented enrollment, uncertain upload, missing files, invalid combined sale histories, stale resolution/replacement previews, concurrent resolutions/resets, cache corruption, folder binding, conflict bypass prevention, cancellation, offline key recovery, absent secrets in SQL, and interrupted status recovery.

No browser, production APK, platform adapter or physical financial-sync verification has run for this uncommitted coordinator. Earlier browser and probe results are not proof of product integration.

## Remaining implementation

### Finish Task 2

- Review the brief against the existing tests. Add any missing explicit edit/delete and restart-retained-upload cases rather than recreating the test file.
- Inspect coordination races and invariants before declaring Task 2 complete. The in-process operation guard uses a WeakSet keyed by Database object; cross-connection/process coordination has not been proved.
- Keep remote apply synchronous after freezing/staging. Platform composition must account for asynchronous financial handlers and invalidate stale forms with the local request epoch.
- Keep setup/recovery secrets outside SQLite and public connection exports. Review cancellation and interrupted setup cleanup.
- Run focused tests, the complete Node/API suite, and both type checks. Commit, immediately sync TokenSave, and run `task-done` for Task 2 using its recorded BASE.

### Tasks 3–5 have not started

- Implement production macOS Keychain and native SecureStore adapters. The manual Keychain primitive check used a password prompt; never use `security -w SECRET` in process arguments. Verify the chosen automated secure-input approach or maintained library before onboarding.
- Reuse desktop loopback OAuth from `scripts/lib/drive-oauth.mjs` and native Google authorization. Tokens stay local and secure. Load credentials lazily so disconnected desktop startup/tests do not require Google setup.
- Wire one coordinator into each active app database. Preserve backup-validation database isolation and package dependency direction.
- Add API mutation guards and native UI guards. Some monthly-review reads write derived state; conflict mode needs a consistent staged read instead of failing those financial screens.
- Use dedicated Fastify route folders and autoload. Preserve existing local-origin and dataset-epoch request protections.
- Use Impeccable for desktop Settings/Sync and the mobile Sync screen, enrollment, key retention, complete-record comparisons/corrections, generation choices, pending/error/recovery states and accessibility.
- Register a **normal Android** OAuth client for `app.financiallife.companion`, using the existing signing certificate. The owner has registered the probe package; normal-package registration has not been confirmed. Prepare the final steps before requesting that owner action.
- Verify complete fictional desktop/mobile round trips, process interruption and persistent conflict read-only behavior. Build the financial APK and obtain a fresh final review.

## Environment and artifacts

- Existing pnpm workspaces and Node/Expo versions are fixed in manifests. Desktop dependencies have not been upgraded.
- Private `.drive/` configuration, personal financial databases, signing files and APKs are ignored. Read only the specific needed fields; never print their contents.
- Probe package: `app.financiallife.companion.driveprobe`. The updated probe is already installed on the owner's Pixel.
- Last delivered probe APK: `apps/mobile/artifacts/financial-life-drive-probe.apk`, SHA-256 `bf253a51ccce84b94500f728605897d67c741b17f32449173a648b5b87d78911`.
- Signing SHA-1: `9E:07:9D:B4:D9:4F:2B:BF:C1:DB:58:62:F8:75:61:AC:DA:DA:73:B7`. Keep the existing keystore and `.android-signing.json`.
- No emulator is running from this work. The physical Pixel may still be connected; inspect ADB inventory before selecting a device. Target explicit serials.
- Prior reviewers `/root/drive_foundation_review` and `/root/offline_review` reviewed earlier delivered work. They have not approved this new coordinator. Use a fresh final reviewer as the execution skill requires.
- Shell/git/network/loopback/ADB actions often need `require_escalated`. OAuth callback tests fail with `listen EPERM` without loopback permission.
- The user requested a document for compaction, not a new agent. No handoff agent was launched.
