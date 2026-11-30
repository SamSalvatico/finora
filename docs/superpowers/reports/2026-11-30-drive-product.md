# Manual Google Drive sync delivery

Desktop and Android now provide explicit Sync now for one encrypted shared dataset. Desktop enrollment confirms separate recovery-secret retention before publication. Both apps provide connection, complete-record conflict resolution, replacement-generation confirmation, and local sync recovery export. Manual JSON transfer remains separate.

Ordinary financial edits, imports, and quote saves are disabled during conflicts. Financial views, cached quote review, and export remain available. Failed correction drafts stay in the screen. Stale previews require a new review. No personal dataset was enrolled or synchronized during development.

## Verification

| Check | Result |
| --- | --- |
| Full Node/API suite after review fixes | 335 passed |
| Full desktop browser suite | 104 passed after the current-checkout review fixes |
| Focused Sync browser checks after review fixes | 4 passed, including compact layout and failed/stale correction retention |
| Root and Android TypeScript checks | Passed |
| Frozen workspace installation | Passed; existing dependency versions retained |
| Expo dependency compatibility | Passed |
| Web production build and Android production bundle | Passed |
| Disposable macOS Keychain write, update, read-back, delete | Passed; no secret values printed |
| Actual Expo SQLite encrypted two-replica sync | Passed for all 20 portable tables and desktop financial report parity |
| Native financial export returned to desktop | Validated and exact 20-table round trip passed |
| Native conflict enforcement and resolution | Passed; final checks include SQLite close/reopen, SQL write rejection, and cached quote reading |
| Native force-stop during an open replacement transaction | Prior dataset, recovery copy, and not-applied operation receipt survived restart |
| Secure storage, revoked access, incomplete transfers, uncertain uploads | Regression checks preserve data, pending edits, and exact retry identities |
| Secret boundaries | Tests cover SQL/backups, encrypted payload content, errors and credentials; no personal data or secrets were printed |
| UI design review | Fresh reviewer disposition: `ship`; Calm Ledger and Material/Paper retained |

The final financial APK passed signature verification, normal-package/ARM64 inspection, checksum verification, installation, startup, and Sync navigation on the emulator. Every existing desktop dependency version is unchanged.

The Android screenshots come from the local Medium_Phone ARM64 emulator. The current APK's Sync screen was inspected in light theme and dark theme at 1.3 text scale. This pass restored the emulator's original light theme and 1.0 text scale. These checks do not establish Google authorization on the owner's normal financial package.

## Final review and corrections

One fresh reviewer inspected the whole Drive change from `b6df233` through `fb250db`, plus the native-check additions. It found six Important code issues. Each fix has a regression that failed before the fix and passed afterward:

1. Apply concurrent-resolution checks to join and shared-generation replacement candidates. Equal financial values must not bypass explicit resolution confirmation.
2. Check previously observed immutable files during join preview and confirmation. Missing publication markers cannot roll an enrolled device back to an older snapshot.
3. Reject authenticated publications whose generation descriptor is missing or whose generation identity differs. A fresh device cannot silently choose an obsolete generation from an incomplete directory.
4. Persist safe authorization-preflight failure status. Preserve the last successful exchange time, pending records, and conflict precedence.
5. Distinguish Android sign-in cancellation from completed authorization.
6. Permit read-only cached quote review during conflicts. Fetching and saving quotes remain guarded.

The UI review also moved conflict decisions ahead of connection setup, removed a dead Open Sync control on the Sync destination, and corrected fictional screenshot status messages. No deferred minor findings remain. The final code fixes were verified by regression tests and the complete Node/API suite. There was no second whole-change review.

## Current-checkout delivery refresh

The continuation found Tasks 4–5 already committed. A later Signal UI update was also present at `50d1a63`. This pass retained that update and checked its integration with the completed synchronization workflow.

A fresh incremental reviewer found two interface issues. Desktop lacked a direct path to review cached quotes after reopening during a persistent conflict. Android showed a redundant Open Sync action on the Sync destination. Both issues are fixed. The desktop regression failed before the fix and passed afterward. It verifies readable cached quotes without a configured provider, no fetch or commit requests, and disabled price-save controls. Native accessibility inspection failed before the navigation fix and passed on the rebuilt APK. The whole-change review above and this incremental review cover the current delivery; no findings remain deferred.

Browser checks now follow the current narrow-screen menu and explicit More columns control. Sync test setup waits for navigation to mount before checking whether the menu is visible. These changes preserve the original pending-write, full-precision and compact-layout assertions.

The refreshed checks passed all 335 Node/API tests and all 104 browser tests. Both type checks, frozen offline installation, official Expo dependency compatibility, and the disposable Keychain check passed. All 28 existing desktop dependency declarations retain their Task 3 versions. The separate native-check APK passed the unchanged shared synchronization/data checks again: encrypted 20-table parity, persistent conflicts, validated resolution, SecureStore, and force-stop rollback/recovery. Its fictional Android export validated on desktop and retained all 20 tables exactly. The rebuilt financial APK passed signature, package, architecture, installation, startup, Sync navigation, and light/dark enlarged-text inspection. No personal data or Google enrollment was used.

## Retained implementation rulings

| Ruling | Reason | Cost if wrong |
| --- | --- | --- |
| Format-2 batches include persistent author and sequence | Distinguish identical edits encrypted independently by two devices | New product format must remain compatible with retained format-1 probe data |
| Publish an immutable authenticated frontier after every segmented batch exists | Prevent partial financial operations from becoming visible | More immutable files and retry metadata |
| Keep the local request epoch separate from shared generation | Reject stale forms without turning ordinary sync into a replacement | Incorrect epoch handling could reject valid forms or cause an unintended reset |
| Exact equal complete post-images agree while retaining all causal identities | Independent edits can produce the same review invalidation | Equal concurrent intent does not require an extra manual choice |
| Existing record/history/resolution conflict takes precedence over a generation decision | Prevent replacement controls from bypassing unresolved financial conflicts | An extra resolution step can be required before choosing a replacement |
| Use interactive macOS security input through stdin, base64 values and verified read-back | Keep secrets outside process arguments and files | Platform-specific storage failure; enrollment must remain unconfirmed |
| Derive read-only reviews inside a rolled-back savepoint with capture suppressed | Preserve financial viewing under persistent SQL guards | Temporary review IDs cannot be used for edits; edits are already blocked |

## APK and owner setup

The delivered artifact is `apps/mobile/artifacts/financial-life.apk`, package `app.financiallife.companion`, ARM64. It uses the existing personal signing identity. The checksum is also retained beside the APK in `financial-life.apk.sha256`.

Final APK SHA-256: 6e616057e0eb041c8fd507c9c17ea6151f64ed46f7df4f23bd0c810a55b0b164

The public signing certificate SHA-256 is `f14e80d43781105891cebe7019c51b57ae3746d31eda334ba270e0ea6fcb40ee`.

[Google setup and physical-device steps](../../google-drive-product-setup.md) give the exact normal package and SHA-1 OAuth registration. The normal package registration and financial-app checks on the Pixel require owner participation. The completed Drive probe cancellation and revocation checks do not need to be repeated. Personal enrollment remains an explicit owner action.

The branch remains `codex/drive-sync`. It was not pushed or merged. Unrelated `.impeccable/reference/` files remain untouched. EODHD feature work remains deferred. There is no scheduled sync, scheduled backup, dated Drive-backup browser, retention policy, or remote deletion.
