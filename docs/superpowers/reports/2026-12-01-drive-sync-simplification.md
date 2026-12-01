# Drive sync simplification delivery

Desktop and Android now support Google sign-in followed by manual **Sync now**. The app discovers one shared encrypted dataset. Connection-file transfer and separate enrollment controls have been removed.

First creation requires separate recovery-secret retention. A new device enters that secret once. Existing local records require a replacement preview, confirmation, and recovery copy. An empty device connects after key validation without the replacement prompt.

The existing desktop dataset, sync identity, and key remain valid. Legacy folders are discovered through generation envelopes. A desktop enrollment interrupted before its first generation upload can resume its known folder and retained key. Other devices can reconnect through the simplified flow.

## Retained protections and cleanup

- Keep immutable encrypted batches, authenticated folder binding, conflict resolution, generation decisions, and local recovery exports.
- Stop on changed Google identities, missing datasets, incomplete discovery, and multiple datasets. Preserve records and pending edits.
- Preserve the Google identity through replica replacement. Release only a provisional identity when an unconnected device explicitly cancels setup or signs out.
- Detect concurrent creation reservations. Retain the affected local datasets and keys for recovery.
- Remove `openCollection()`, its isolated test, `/api/sync/connection`, and `/api/sync/enroll/preview`. Keep development authorization probes.
- The normal Android build includes only the public web OAuth client ID. The configured desktop client secret and private configuration file were absent from the APK bundle and entries.

## Verification

| Check | Result |
| --- | --- |
| `pnpm test` | 369 passed, 0 failed |
| Desktop Sync Playwright suite | 10 passed, 0 failed |
| `pnpm typecheck` | Passed |
| `pnpm mobile:typecheck` | Passed |
| `pnpm build` | Passed |
| Android bundle | Passed |
| Signed normal Android APK | Passed |
| APK signature and public configuration checks | Passed |
| `git diff --check` | Passed |

A fresh code review found setup recovery and identity-retention issues. Regression tests reproduced those issues before the fixes and passed afterward. The review also caught an empty Android join passing the wrong confirmation; both native callers now confirm the validated empty join automatically.

Desktop creation and compact conflict layouts were inspected. The final normal APK was installed as an update on an isolated Android emulator with temporary empty app data. Its initial Sync screen rendered correctly with Google sign-in available before setup and no connection-file controls. No Google account was signed in and no financial dataset was uploaded during this check.

## Android artifact

- APK: `apps/mobile/artifacts/financial-life.apk`
- APK SHA-256: `c8737c988a53c688c0cc9c939bc7260d94f230366a0e467abb3d71a2575f6e7a`
- Signing certificate SHA-256: `f14e80d43781105891cebe7019c51b57ae3746d31eda334ba270e0ea6fcb40ee`
- The existing personal signing identity was retained.

## Remaining owner checks

Live Google authorization, cross-device discovery with the configured normal application, and complete financial sync on a physical Android phone were not exercised. Follow [the setup and verification guide](../../google-drive-product-setup.md) with fictional records before choosing personal enrollment. The completed authorization probe checks do not need to be repeated.

No material review finding remains deferred. No personal desktop database, physical phone records, or personal Drive files were changed.
