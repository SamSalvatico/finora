# Local app access

Status: approved for implementation planning.

## Purpose and scope

Protect Financial Life's desktop UI and local API while preserving offline use. One person owns each financial dataset. The same person can keep synchronized copies on several devices. Each device has its own local database and app access credential.

Google sign-in remains optional for Drive synchronization. It does not unlock the app or recover the app PIN. Keep the existing mobile OS verification; mobile accesses its own SQLite database and does not use desktop API sessions.

This design replaces the desktop frontend-only boundary in [ADR 0016](../../adr/0016-desktop-app-unlock-without-api-authentication.md). [ADR 0017](../../adr/0017-local-dataset-ownership-and-api-access.md) records the agreed decisions. New behavior requires implementation; the current API is still unauthenticated.

Do not add hosted accounts, registration, a user table, roles, shared datasets, or a database per Google identity. Stored files rely on OS permissions and disk encryption. This boundary does not defend against someone who controls the owner's OS account or copies an unencrypted database.

## Components and trust boundary

Keep the API bound to `127.0.0.1`. Serve the browser UI and API from the same origin. Use `@fastify/autoload` for plugins and routes. Give each new application route a dedicated folder under `apps/api/src/routes`.

Register access enforcement in a Fastify scope that covers all application routes. Deny protected requests by default, including reads, downloads, imports, backups, settings, pricing, and all main sync routes. Authorization must run before protected handlers access data or perform work.

Allow only these public capabilities:

- Static assets for the unlock screen. They contain no financial records.
- The existing health response, containing only service status.
- Minimal setup status and PIN verification endpoints, with attempt limits.
- Setup and recovery completion endpoints that require an independently issued local capability.

Keep Host checks on API requests and same-origin/CSRF checks on state-changing browser requests. Cookie authentication does not replace these checks. Google OAuth uses its existing separate, temporary loopback callback listener and does not make the main sync API public.

Use the existing loopback-only transport. Do not expose this service over a LAN or the internet with these deployment assumptions.

## Local credential

Use one mandatory six-digit PIN per local installation. Use Node's asynchronous `crypto.scrypt` with a random salt and constant-time verifier comparison. Store the verifier and its parameters in app-private access state outside the financial dataset. Do not synchronize or include this state in financial backups. Never store the plain PIN.

The API owns PIN verification and attempt limits. Retain the current baseline: after five failed attempts, reject further verification attempts for 30 seconds. Share this budget across browser profiles and across unlock and sensitive-action checks. Persist the attempt state so restarting the API does not bypass the wait. Failed attempts never delete financial records.

Changing a PIN requires the current PIN and confirmation of the new PIN. Revoke all browser sessions after a successful change. Credential state that cannot be read or verified must fail closed and direct the owner to local recovery.

## First setup and recovery

The launcher authorizes first setup through a random, short-lived, single-use capability. A supported local command provides the equivalent trusted entry point when the API runs without the launcher. Ordinary browser requests cannot issue this capability.

Pilot users open the installed macOS app. The launcher opens **Create your PIN** on first launch with a new installation. Direct server launches and the setup command are for development.

While setup is incomplete, show **Set up app PIN…** in the native Financial Life menu. Selecting it opens the setup form with a fresh link. If the user closes the tab or the link expires, they can use that menu item to resume. When the browser needs a fresh link, direct the user to the menu item. Hide the item once the owner creates a PIN. The ordinary **Open Financial Life** action only opens the browser page.

Pass the capability to the intended browser through a URL fragment, remove the fragment immediately, and exchange it through a same-origin request. Do not place it in query strings, persistent browser storage, or logs. Bind it to the running installation and purpose and expire it after five minutes. After the owner enters the new PIN twice, check and consume the capability immediately before saving the PIN.

A configured installation cannot obtain a reset merely by reopening the app. Forgotten-PIN recovery requires confirmation through the separate **Reset app PIN…** launcher action or an explicit local recovery command. Recovery revokes every session, preserves financial data, and authorizes a new PIN through the same bounded capability mechanism. It must not expose financial data during recovery.

Existing browser PIN verifiers cannot establish server ownership. On upgrade, require fresh device-local setup through the trusted entry point. Ignore old browser verifiers for API authentication. Deleting browser storage cannot erase or replace the device-local credential.

App PIN recovery is separate from the encrypted-sync recovery secret. Restore and synchronization must not overwrite local access state.

## Sessions and browser tabs

After successful verification, issue a random opaque session identifier in an `HttpOnly`, host-only cookie with `SameSite=Strict` and `Path=/api`. Keep sessions in API memory. Do not store authentication tokens in localStorage or reuse Google tokens as app sessions. The shipped `http://127.0.0.1` origin remains unencrypted loopback transport; require the `Secure` cookie attribute if transport becomes HTTPS.

Tabs in the same browser profile and origin share the session. Other browser profiles have separate sessions. A valid session can survive a page reload. API restart invalidates every session.

Keep a tab covered until the API confirms its session is valid. Unlocking a shared session allows its visible tabs to resume. Hidden tabs stay covered. Lock now revokes the browser session and locks all its tabs. A server rejection must lock the UI even if a cross-tab notification was missed.

Use the following deadlines:

| Condition | Result |
| --- | --- |
| A tab becomes hidden | Immediately cover that tab and stop its new financial requests. |
| All session tabs remain hidden for 30 seconds | Expire the shared session. |
| No user activity for five minutes | Expire the shared session. |
| Session reaches 12 hours | Expire it regardless of activity. |
| API restarts | Invalidate all sessions. |

The API owns all deadlines. Distinguish user input from automatic polling and visibility reports. User input across the session's tabs can update activity. Polls must not extend idle expiry. Use expiring visibility reports so a closed, crashed, or suspended tab cannot keep a session alive indefinitely.

Keep drafts in covered UI state after a later lock. Stop new financial requests and polling while locked. Resume only after the session is valid and the tab is visible. Never automatically replay interrupted writes. Mark responses containing financial records or secrets as non-cacheable.

## Fresh verification for sensitive actions

Verify the PIN again for each of these actions:

- Change the PIN.
- Replace the financial dataset through backup restore.
- Export a full financial backup.
- Reveal a synchronization recovery secret.

Enforce these checks in the API, rather than only in a confirmation dialog. Prefer verification on the action request, with no reusable browser-wide verification grace period. PINs must not appear in URLs or logs.

Apply the checks by effect. An equivalent sync-based dataset replacement needs the replacement check. Exporting a retained recovery copy needs the full-backup check. A sync action that creates and returns a new recovery secret needs the secret-reveal check. Ordinary Sync now requests that do neither use the normal app session.

Ordinary financial edits use the current session. Existing review and confirmation steps for destructive operations still apply.

## Work already accepted

An operation is accepted after all required access and fresh-PIN checks succeed. Accepted work may finish after locking or session expiry. Locking does not roll back financial changes or interrupt an accepted restore midway.

Reject subsequent protected requests until unlock, including status requests and downloads. Do not display a late response after the UI locks. A separately submitted price commit requires a valid session even if its earlier price fetch finished while locked.

## Verification criteria

Use API integration tests and browser checks for the actual boundaries:

1. Reject unauthenticated reads, writes, backups, downloads, and sync requests. Confirm the minimal public exceptions disclose no financial data.
2. Reject setup and recovery without a valid local capability. Reject reused, expired, wrong-purpose, and cross-origin capabilities.
3. Verify that browser PIN records cannot authenticate or reset the installation. Clearing browser storage leaves the API protected.
4. Verify attempt limits across browser profiles, sensitive actions, and API restart.
5. Verify shared-tab unlock and lock, separate browser-profile sessions, reload reuse, and PIN-change revocation of every session.
6. Verify all session deadlines with controlled time. Automatic polling must not extend activity. Closed or suspended tabs must not preserve access.
7. Verify fresh PIN enforcement for each sensitive action and equivalent sync or recovery-copy paths.
8. Verify that accepted work finishes after lock, new work is rejected, drafts remain covered, and interrupted writes are not replayed.
9. Verify that backup restore and sync preserve the device-local PIN and do not export access state.
10. Verify the packaged launcher and local command can complete initial setup and recovery offline. Keep mobile OS unlock behavior intact.
11. Verify that the installed app can resume setup after tab closure or link expiry. Confirm that **Open Financial Life** issues no capability and that **Set up app PIN…** disappears after setup.

## References

- [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html): deny by default and verify permissions on every protected request.
- [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html): session cookies, revocation, and server-enforced expiration.
- [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html): verification limits and fresh verification for sensitive actions.
- [Node crypto documentation](https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback): asynchronous PIN key derivation with `scrypt`.

The six-digit PIN is a deliberate choice for the agreed local-only protection boundary. It is not a proposed credential policy for a hosted service.
