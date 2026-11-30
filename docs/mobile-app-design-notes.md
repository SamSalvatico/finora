# Android companion design discussion

Status: design decisions confirmed. Folder and package-manager rework authorized and completed; mobile and synchronization implementation remain later stages.

## Confirmed requirements

- Personal use on one Google Pixel 8 Pro running Android 17.
- Manual APK installation is acceptable.
- View total tracked financial assets, cash by account, investment holdings, allocation, and unrealized profit/loss using the latest saved prices. Show price dates.
- Add, edit, and delete cash balance snapshots, accounts, instruments, and investment transactions (initially purchases and sales).
- Investment transactions do not automatically rewrite cash balance snapshots.
- Fetch new prices when connected.
- All other listed operations must work offline. Synchronization requires a connection.
- Preserve JSON compatibility. Internal mobile storage remains open.
- Desktop and mobile can both edit between synchronizations. Preserve independent changes and detect conflicts.
- Folder access initially uses explicit JSON import/export, without automatic folder synchronization.
- Historical reports, monthly reviews, and allocation planning are outside the first mobile release.
- Resolve conflicting edits and delete-versus-edit cases manually. Keep both versions until resolution; do not choose by device timestamp.
- Validate combined data before applying it.
- Retain and synchronize the full dataset, including desktop-only data. Refuse synchronization if a newer format cannot be safely preserved.
- Use Google Drive as the first shared destination, with an explicit Sync now operation on both devices. Background synchronization is deferred.
- JSON backup restore remains validated full replacement with confirmation and a recovery copy. It is separate from synchronization.
- Require an explicit decision before a restored dataset can replace shared data.
- Build mobile with React Native, Expo, and TypeScript, using local SQLite.
- Fetch prices directly from mobile while desktop is off. Configure provider credentials separately on each device; exclude them from financial synchronization.
- Encrypt synchronized financial data before uploading to Drive. Keep a separate recovery secret; Google sign-in alone does not recover it.
- Use pnpm workspaces, one root lockfile, and workspace:* dependencies for local packages. Start with pnpm scripts without extra build orchestration.
- Apps: web (React/Vite), api (Fastify and Node adapters), mobile (Expo and Android adapters).
- Shared packages: domain (financial types, rules, validation, calculations), data (SQLite schema, migrations, records, JSON backups), sync (change tracking, merge rules, synchronization protocol).
- Shared packages cannot import apps. Domain has no React, Fastify, SQLite, or platform dependencies. Keep platform adapters in apps and separate web/mobile UI code.
- Share migrations and financial behavior. Isolate SQLite driver differences behind a small interface.
- Generate a strong recovery secret once, require confirmation that it was saved separately, and store each device's copy using secure storage.
- Keep JSON backups under their existing rules; encrypted synchronization uses a separate format.
- Use a visible app-managed Financial Life folder in Google Drive for encrypted synchronization files, separate from manual JSON backups.
- Initially support one synchronized dataset, initialized from desktop. Mobile downloads it on first connection.
- Connecting a device that already has data requires an explicit choice and a recovery copy; do not overwrite or merge unrelated datasets silently.
- Provide conflict resolution on both apps: compare complete records, select a version or enter a corrected record, and validate linked financial records together. Do not automatically combine conflicting fields.
- Deliver in stages: workspace restructuring and shared behavior; offline mobile with JSON transfer and price fetching; encrypted Drive synchronization on both apps.
- Upload separate encrypted change batches with stable identities, retaining change history and deletion markers. Retries must not duplicate changes. Initially do not prune history automatically.
- When a conflict is detected, keep all financial screens within the app's scope readable but block ordinary creation, editing, deletion, imports, and saved price updates until resolution. Permit validated conflict resolution and required recovery controls. Persist read-only mode across restart and enforce it at mutation interfaces as well as in the UI.
- Publishing a restored backup as shared data starts a new synchronization generation after explicit confirmation. Other devices retain their local data and must explicitly join the restored dataset; do not silently discard or reapply pending edits.

## Existing architecture

- The desktop application uses SQLite as primary storage.
- ADR 0010 defines versioned JSON financial backups and full replacement restore, without merging.
- The repository uses one npm package. The React web client depends on the local Fastify API.
- Entity IDs use UUIDs. Cash snapshots and prices use account/instrument plus date as their keys.
- There is no general record revision, deletion marker, or synchronization change log.
- The backup validator accepts only its exact versioned schema. Synchronization needs its own metadata or protocol.
- Price-fetch credentials are local server configuration and are excluded from backups.

## Open decisions

- Detailed synchronization metadata and Drive protocol verification.
- Encryption mechanism, platform credential storage, and loss/revocation recovery behavior.

Use the existing glossary terms Cash balance snapshot and Investment transaction.
The detailed synchronization protocol remains undecided.
