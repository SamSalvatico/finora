# Desktop app unlock

The web UI requires a six-digit PIN before it shows financial records or makes API requests. This applies to the macOS launcher and direct browser visits. Mobile app unlock continues to use the phone's operating-system verification.

## Set up and unlock

1. Open Financial Life in your browser.
2. Enter a new six-digit PIN, then enter it again to confirm.
3. Select **Create PIN** to open your records.

Each browser profile and site address has its own PIN setup. For example, `http://127.0.0.1:3000` and `http://localhost:3000` have separate setups. Tabs for the same address share the PIN, but each tab unlocks separately.

Reloading or reopening the page requires the PIN. Hiding the page hides financial data and pauses new API requests immediately. Returning in less than 30 seconds resumes access. Returning after 30 seconds requires the PIN. Unsaved drafts remain in memory until the page reloads or closes, or the dataset is replaced.

Five incorrect PIN attempts start a 30-second wait shared by tabs for the same address. Reloading does not remove that wait. Failed attempts never delete financial records.

## Lock or change the PIN

1. Open **Settings**, then find **App unlock**.
2. Select **Lock now** to lock all tabs for this address.
3. To change the PIN, select **Change PIN**.
4. Enter the current PIN and the new PIN twice, then select **Save PIN**.

A PIN change locks every tab. Unlock each tab with the new PIN. PIN protection cannot be disabled in settings.

## Recover a forgotten PIN

Reset only the browser's PIN setup. The SQLite financial database and saved records stay unchanged. Reloading clears unsaved drafts in that tab.

1. Open the locked page at its usual address.
2. Open the browser's developer tools.
3. Find **Local Storage** under **Application** or **Storage**, depending on the browser.
4. Select the exact address shown in the page's address bar.
5. Delete only the key `financial-life.app-unlock.pin`. Keep the other storage entries.
6. Reload the page.
7. Create and confirm a new PIN.

Use the same steps if the saved PIN setup is corrupt. If the browser blocks storage or cryptographic features, allow those features or use a browser profile that supports them, then retry. The financial UI stays blocked when protection cannot load.

## Request and storage boundary

This feature controls access through the frontend. The API remains unauthenticated. It does not encrypt the financial database. Someone who controls browser storage can reset the PIN setup.

The browser stores a random salt and a PIN verifier derived with PBKDF2-SHA-256, using 600,000 iterations. It does not store the plain PIN or send it to the API. Browser Web Crypto, Web Locks, and local storage are required. No extra package or operating-system credential prompt is used.

Reads wait locally while access is paused. Polling does not accumulate requests during the pause. A save already received by the server can finish after the page hides or locks. The frontend does not replay interrupted saves automatically. Unlock, check the saved result, then decide whether to retry.

## Verification

The controller tests cover setup, stored verification, relock timing, cooldown, multiple tabs, storage failure, and interrupted verification. Request tests cover blocked writes, paused reads, interrupted saves, and dataset replacement during a pause. Browser tests cover the complete PIN flow, draft retention, hidden keyboard shortcuts, open pickers, and settings. Existing financial browser tests enter through the real PIN form.

See [controller tests](../tests/desktop-app-unlock.test.ts), [request tests](../tests/desktop-request-gate.test.ts), and [browser tests](../tests/browser/app-unlock.spec.ts).
