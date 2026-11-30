# Android companion design

Status: consolidated design. The workspace and offline mobile implementation are complete. Mobile physical-device verification remains open; encrypted synchronization is a later stage.

## Purpose and scope

Provide a personal Android app for a Pixel 8 Pro running Android 17, installed manually as an APK. It operates independently of the desktop server.

Show total tracked financial assets, cash by account, investment holdings, allocation, and unrealized profit/loss using saved prices with visible price dates. Support creation, editing, and deletion of accounts, instruments, cash balance snapshots, and purchase/sale investment transactions. Preserve current financial invariants, including independent cash snapshots and transaction-history validation.

These operations work offline. Price fetching and synchronization require a connection. Fetch quotes directly from the phone with locally configured provider credentials; fetching and saving a price remain separate actions.

Historical reports, monthly reviews, allocation planning, background synchronization, and automatic folder synchronization are outside the first mobile release. Retain all desktop-only records and evidence despite the smaller mobile interface.

## Workspace and module ownership

Use pnpm workspaces, one root lockfile, explicit workspace:* local dependencies, and pnpm scripts without additional build orchestration.

| Path | Responsibility |
| --- | --- |
| apps/web | Existing React/Vite desktop interface |
| apps/api | Fastify composition, server configuration, Node adapters |
| apps/mobile | React Native/Expo interface and Android adapters |
| packages/domain | Financial types, rules, validation, calculations |
| packages/data | SQLite schema, migrations, records, JSON backups |
| packages/sync | Change tracking, merge rules, synchronization protocol |

Shared packages cannot import apps. Domain has no React, Fastify, SQLite, or platform dependencies. Data uses domain. Sync uses shared data and financial behavior without placing synchronization dependencies in domain. Apps compose the modules and supply platform adapters for Drive authorization, transport, secure storage, and SQLite drivers. Keep shared migrations and isolate driver differences behind a small interface. Web and mobile use separate UI code.

Move existing client, server, and shared code by responsibility. Keep Fastify autoload plugins and dedicated route folders under apps/api/src. Preserve desktop behavior during restructuring.

## Local data and JSON transfer

Use SQLite on each device. Preserve the versioned JSON financial backup contract and complete desktop-only data. A newer incompatible format must stop synchronization rather than lose fields or records.

Explicit JSON import is backup restore: validate the complete dataset, confirm replacement, retain a recovery copy, and apply the replacement atomically. It does not merge records or imply permission to replace synchronized data. JSON exports remain under the existing unencrypted backup rules; encrypted synchronization uses a separate format.

## Shared dataset and security

Initially support one synchronized dataset. Desktop initializes it in a visible app-managed Financial Life folder in Google Drive. Mobile downloads it on first connection. Connecting a device with existing data requires an explicit choice and recovery copy.

Encrypt financial synchronization payloads before upload. Generate a strong recovery secret and require confirmation that it has been saved separately, for example in a password manager. Store each enrolled device's copy through platform secure storage. Exclude provider credentials and authorization tokens from financial synchronization and backups. Google sign-in does not recover the encryption secret.

Use established authenticated encryption through a maintained implementation, selected and verified for both runtimes before stage three product work. Do not design a custom cipher. Loss of every enrolled device and the recovery secret makes encrypted cloud data unrecoverable.

## Synchronization behavior

Both apps expose Sync now. Offline changes are retained durably. Exchange separately encrypted change batches with stable identities, change history, and deletion markers. Avoid replacing one shared mutable financial file. Deduplicate retries and detect incomplete or invalid batches. Initially retain history without automatic pruning.

Preserve independent changes. Detect concurrent changes through record ancestry or equivalent revision metadata, never device-clock ordering. Cash snapshots and price observations need conflict identities based on account/instrument and financial date. Validate dependencies and financial histories, not only individual rows. Keep incoming changes separate until their combined result can be applied atomically to a valid local dataset.

Both apps show complete conflicting records and support version selection or corrected-record entry. Do not automatically combine conflicting fields. Retain both versions until resolution. A resolution must account for all conflicting versions and itself synchronize. Further concurrent resolutions must be detected rather than silently overwrite one another.

After this device detects a conflict, keep every financial screen available within that app's scope readable, using the last valid local dataset. Block ordinary financial mutations, including creation, editing, deletion, imports, and saving fetched prices, until resolution. Conflict resolution is the controlled exception: it can apply a validated resolution. Keep required authorization/key recovery, synchronization retry, and export of preserved local data available. Retries must not bypass unresolved conflicts. Persist read-only mode across restart and enforce it at mutation interfaces as well as in the UI. An offline device cannot know about a conflict discovered elsewhere; it enters read-only mode when its own synchronization detects that conflict.

Publishing a restored backup requires explicit confirmation and starts a new synchronization generation. Other devices preserve local data and must explicitly join the new generation. Never silently discard or replay their pending edits into that generation. Concurrent replacement attempts must be detected and resolved explicitly.

Network failures and revoked authorization preserve local records and pending changes. Report pending, failed, conflicted, or successful status accurately. Success applies to the exchanged changes observed during that operation; it cannot promise another offline device has no pending edits.

## Delivery and verification

1. Restructure the workspace and extract shared financial behavior. Verify existing desktop behavior, backup compatibility, package imports, and financial calculations.
2. Build offline mobile operations, explicit JSON transfer, and direct price fetching. Verify persistence after restart, rollback on interrupted writes/imports, financial validation parity, and full desktop-mobile-desktop backup round trips. Install and exercise the APK on the target phone.
3. Add encrypted Drive synchronization and conflict resolution to both apps. Before product integration, verify native Android authorization and desktop loopback authorization can access the same app-created files. Use an Expo development build for native integration checks. Verify the encryption implementation and secure storage on both platforms.

Stage three must demonstrate simultaneous uploads, retry deduplication, interrupted transfers, partial listings, edit/edit and delete/edit conflicts, dependency conflicts, concurrent resolutions, invalid histories, incompatible versions, restore-generation changes, and recovery on a replacement device. Verify conflict read-only mode preserves viewing, rejects ordinary mutations, survives restart, and permits validated resolution. Verify secrets never enter financial backups or synchronization payloads.

Drive documentation does not establish a safe conditional-overwrite contract for one shared JSON file. Separate batches avoid that assumption, but file discovery, duplicate creation, reset signaling, and recovery still require a concrete protocol and focused verification before implementation. OAuth configuration and native-library selection also require verification; manual APK installation does not remove those requirements.

## References

- [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/)
- [Expo workspaces](https://docs.expo.dev/guides/monorepos/)
- [Expo Google authentication](https://docs.expo.dev/guides/google-authentication/)
- [Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/)
- [Drive authorization scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- [Drive update reference](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/update)
- [Decision notes](mobile-app-design-notes.md)
- [Mobile stack decision](adr/0011-android-companion-with-expo-and-sqlite.md)
- [Synchronization decision](adr/0012-encrypted-multi-device-synchronization.md)
- [Workspace decision](adr/0013-pnpm-workspaces-and-shared-financial-modules.md)
