# Request to simplify Google Drive sync

Requested: 2026-11-30.
Status: recorded for future work. Do not implement as part of this request.

The current sync workflow is too difficult. The owner wants a simple workflow on both desktop and Android after Google sign-in.

## Desired first sync

- Either desktop or Android can create the shared sync file. Setup must not require starting on desktop.
- After sign-in, one click creates the shared sync file and performs the first sync when no file exists.
- The app handles the setup behind that action. The owner should not need a separate enrollment workflow.

## Desired later sync

- Devices signed in with the same Google account find the existing shared sync file automatically.
- One click on **Sync now** synchronizes with that file, including when another device created it.
- The ordinary flow must not require connection-file export/import, copied identifiers, or repeated setup steps.
- Sync remains an explicit owner action.

## Future design work

Work out how encryption, key access, recovery, conflicts, and existing local records fit this simpler workflow. This note does not choose an implementation or authorize removing data protection.

“Sync file” describes the owner's desired experience. The internal storage format remains a future design choice.

Keep the current implementation unchanged until this change is requested for implementation.
