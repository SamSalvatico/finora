---
status: accepted
---

# Desktop app unlock without API authentication

The unauthenticated API boundary in this decision is superseded by [ADR 0017](0017-local-dataset-ownership-and-api-access.md). This document records the existing behavior; the remaining unlock details must be reviewed when API enforcement is designed.

Add desktop app unlock with an app-managed PIN to hide financial data and block frontend API requests until the user unlocks the app. Keep the API unauthenticated for now, as requested.

This boundary controls access through the frontend. It does not restrict direct API access or add encryption to stored financial data. A visual cover alone is insufficient because the web UI currently requests data on startup, on focus, and through polling.

Apply the lock to both the macOS launcher's browser page and direct visits to the web UI. Require local PIN setup before the first API request. Store the PIN setup separately for each browser profile and site origin; do not synchronize it through the API.

Hide financial data and pause all new frontend API requests immediately when the page becomes hidden. Require PIN verification after 30 seconds away, and after every reload or reopening. A return before 30 seconds does not require another PIN verification. Resume requests only when the page is visible and unlocked.

Use a six-digit PIN, entered twice during setup. Store a verifier rather than the plain PIN. After five failed attempts, require a 30-second wait. Failed attempts never delete financial data.

Tabs in the same browser profile and site origin share the PIN setup but unlock independently. Unlocking one tab does not unlock another tab. Provide Lock now and Change PIN controls in unlocked settings. Require the current PIN before changing it, and lock all open tabs after a successful change. Keep PIN protection mandatory.

Preserve unsaved drafts behind the lock. Server work that started before the lock may finish; the frontend lock does not roll it back. Do not automatically replay interrupted saves after unlock.

Provide documented steps to reset the browser's local PIN setup if the user forgets the PIN. Require a new PIN after reset, and leave the financial database unchanged. Do not provide a reset button on the locked screen. Someone with control of browser storage can reset this privacy lock.

The mobile app uses operating-system verification rather than a separate app PIN; see [ADR 0015](0015-mobile-app-unlock-with-device-credentials.md).

## Lock behavior

Lock now locks every open tab for the same browser profile and site origin. Automatic lock timing remains independent for each tab. Share the failed-attempt wait across those tabs.

If stored PIN setup is invalid, or the browser cannot store or verify the PIN, keep financial data hidden and block API requests. Show a clear error with the documented recovery steps instead of opening the financial UI.

Gate the financial UI before its first mount and guard the shared API request path. Retain drafts after later locks while preventing access to the covered financial UI. Verify startup, visibility timing, request suspension, draft retention, PIN changes, recovery, and multiple tabs before release.

See the [desktop app unlock guide](../desktop-app-unlock.md) for user instructions, PIN recovery, and the request boundary.
