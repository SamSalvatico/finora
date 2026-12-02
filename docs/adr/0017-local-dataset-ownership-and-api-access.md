---
status: accepted
---

# Local dataset ownership and API access

Keep Financial Life local-first and usable offline without Google sign-in. The initial release has one owner per financial dataset, no shared access, and one local database per owner on each device. Synchronized copies can belong to the same owner. Google sign-in remains optional for Drive synchronization and does not establish app access.

App unlock must establish a session that the local API verifies before permitting protected requests. Direct API access without a valid app session must be rejected. Locking must revoke the relevant session's access. This replaces the unauthenticated API boundary in [ADR 0016](0016-desktop-app-unlock-without-api-authentication.md); it does not claim that API enforcement exists today.

The initial protection covers access through the UI and direct requests to the local API. Stored files rely on operating-system permissions and disk encryption. App access does not protect copied databases or defend against someone who controls the owner's operating-system account.

## Desktop credential

Keep the six-digit app PIN. Verify the PIN and enforce failed-attempt limits in the local API. Use one PIN per local installation across browser profiles. Store a salted verifier outside synchronized financial data. Different devices can use different PINs.

## Browser sessions

Tabs in the same browser profile and site origin share one app session. Unlocking one tab unlocks the others. Lock now revokes that browser session and locks all its tabs. Other browser profiles have separate sessions. This replaces independent tab unlock from ADR 0016.

## Setup and recovery

First PIN setup and forgotten-PIN recovery require an action through the local launcher or a local command. An arbitrary browser request must not be able to claim an unconfigured installation or reset its PIN.

Recovery preserves financial data, revokes all app sessions, and requires a new PIN. Clearing browser storage does not reset app access. App access recovery remains separate from the encrypted-sync recovery secret.

## Session lifetime

Hide each tab's financial data immediately when that tab becomes hidden. Lock the shared session after all its app tabs have been hidden for 30 seconds. Lock after five minutes without user activity across its tabs; polling does not count as activity. Require unlock after 12 hours even with continued activity. The API enforces expiration and invalidates all sessions on restart. A page reload can reuse a session that is still valid.

## Sensitive actions

Require another PIN confirmation to change the PIN, replace the dataset through backup restore, export a full financial backup, or reveal the synchronization recovery secret. Ordinary financial edits use the existing session. A successful PIN change revokes every browser session and requires unlock again.

## Work already started

An operation accepted while unlocked can finish after the app locks. Locking blocks new protected requests; it does not cancel accepted work or roll back completed changes. Preserve unsaved drafts behind the lock. Never automatically replay an interrupted save after unlock.

See the [app access design](../superpowers/specs/2026-12-02-app-access-design.md) for the proposed implementation boundaries and verification criteria.
