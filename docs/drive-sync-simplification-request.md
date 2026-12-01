# Request to simplify Google Drive sync

Requested: 2026-11-30.
Status: implemented and locally verified on 2026-12-01. Physical-device Google authorization remains an owner check.

The current sync workflow is too difficult. The owner wants a simple workflow on both desktop and Android after Google sign-in.

## Desired first sync

- Either desktop or Android can create the synchronized dataset. Setup must not require starting on desktop.
- After sign-in, **Sync now** starts creation and the first sync when no dataset exists. First creation must also satisfy the existing requirement to save the recovery secret separately.
- The app handles the setup behind that action. The owner should not need a separate enrollment workflow.

## Desired later sync

- Devices signed in with the same Google account find the existing synchronized dataset automatically.
- One click on **Sync now** synchronizes with that dataset, including when another device created it.
- The ordinary flow must not require connection-file export/import, copied identifiers, or repeated setup steps.
- Sync remains an explicit owner action.

## Design constraints

Preserve the existing conflict rules and data protection when implementing discovery, first creation, recovery, and desktop compatibility.

The owner confirmed that “sync file” means one synchronized dataset. Keep the current internal encrypted batch, generation, and publication files.

The owner requested implementation after confirming the decisions below.

## Design review: 2026-12-01

The owner repeated the request for Google sign-in followed by manual synchronization with the same shared data. Both design rounds are confirmed below.

### Behavior before implementation

- The connection file contains a format version, dataset ID, Drive folder ID, and public web client ID. It contains no financial records or encryption key.
- First connection requires that metadata and a separate recovery secret. A connected device saves the metadata and key locally for later **Sync now** operations.
- Android obtains its sign-in configuration from the connection file. Login before file selection requires a separate source for that public configuration.
- Drive access currently lists files inside a known folder. Automatic dataset discovery is not implemented.
- The shared dataset uses separate encrypted batch, generation, and publication files. Removing connection-file transfer does not require changing this protocol.
- Android does not expose dataset creation. Either-device creation requires an additional change.

Evidence: [connection metadata](../packages/sync/src/remote.ts), [enrollment and synchronization](../packages/sync/src/coordinator.ts), [Drive transport](../packages/sync/src/drive.ts), and [Android runtime](../apps/mobile/src/sync/runtime.ts).

### Focused code audit

- `openCollection()` in [crypto.ts](../packages/sync/src/crypto.ts) has no current application caller. Only `tests/sync-retry.test.ts` uses it. The live downloader uses `unseal()` and checks duplicate immutable bytes separately. This helper is a cleanup candidate.
- `/api/sync/connection` has no current UI caller. Both interfaces export the connection from sync status. The registered endpoint remains reachable, so it is a redundant endpoint candidate rather than unreachable code.
- Connection-file import, join preview, and recovery remain active application paths. Removing file transfer must preserve required join validation and recovery behavior.
- Authorization probes remain reachable through explicit development commands. The owner confirmed that they will remain available for troubleshooting.

This was a focused reference audit, not a complete repository audit. The audit itself changed only documentation. Implementation subsequently removed `openCollection()`, the redundant connection endpoint, and the separate enrollment-preview endpoint.

### Confirmed decisions

Confirmed by the owner on 2026-12-01:

1. Both devices find one synchronized dataset automatically. Keep the current internal Drive files.
2. Keep encryption independent of Google sign-in. Require the recovery secret once on each new device, then use secure local key storage for later manual sync.
3. Before replacing existing local records on first connection, show a preview and require confirmation. Retain a recovery copy. An empty device does not need the replacement prompt.
4. On first creation, **Sync now** shows the generated recovery secret and requires confirmation that it was saved separately. The same flow then creates and synchronizes the dataset. Either desktop or Android can create it.
5. If a connected device cannot find its dataset, the Google account changes, or discovery finds multiple datasets, stop and explain the required action. Preserve local records. Do not silently create another dataset or choose one by modification date. A new device with no existing dataset can use the creation flow.
6. Preserve the current desktop dataset and its existing synchronization identity and encryption key, if configured. Keep the existing shared dataset valid. Other devices may require reconnection through Google sign-in, discovery, and the recovery secret. Automatic migration of every device is not required. Remove connection-file import/export from the normal interface.
7. Remove `openCollection()` and the connection endpoint with no UI callers as part of implementation. Retain optional authorization probes, join validation, encryption, conflict handling, and recovery behavior.

Automatic discovery replaces manual metadata transfer. It does not provide the encryption key.

### Agreed user flow

1. Sign in to Google. Signing in does not start synchronization.
2. Choose **Sync now**. Find the existing synchronized dataset automatically, or start first creation when appropriate.
3. On a new device joining an existing dataset, enter the recovery secret once. Confirm replacement if that device has existing local records.
4. On first creation, save the new recovery secret separately and confirm retention before publication.
5. Use **Sync now** for later synchronization. The app uses saved connection metadata and secure local key storage.

No product decisions remain open from these two design rounds. Implementation must verify discovery, interrupted or simultaneous creation, desktop compatibility, and the retained data-protection rules.

### Implementation notes

- Discovery uses app-created Financial Life folders and untrusted public dataset hints. Authenticated download still validates the dataset, generation, and folder binding before applying records.
- New folders carry a dataset reservation. Existing desktop folders can be discovered from generation envelopes without a connection-file transfer. A saved pending desktop enrollment can resume an older unmarked folder before its first generation upload.
- The Google Drive user identity is retained locally through joining and generation replacement. A changed identity stops an active connection. Explicit cancellation or sign-out releases only an unconnected device's provisional identity.
- Android's normal APK build includes only the configured public web client ID. Private desktop OAuth credentials remain outside the app bundle.
- Setup and recovery instructions are in [Google Drive sync setup and delivery](google-drive-product-setup.md).
- Verification and Android artifact details are in the [delivery report](superpowers/reports/2026-12-01-drive-sync-simplification.md).
