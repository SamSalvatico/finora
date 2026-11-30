# Encrypted Drive synchronization protocol

Status: implementation specification. The existing synchronization decisions remain binding. The user tested the offline app and requested Drive work before further EODHD work. The owner completed the phone-reply/desktop-verification exchange. The owner also confirmed sign-in cancellation and grant revocation/reconnection. Financial product integration is not active.

## Goal and delivery gates

Synchronize the complete retained dataset between desktop and Android after explicit Sync now. Keep offline financial access. Preserve independent changes and detect concurrent changes through ancestry. Conflicts keep the last valid financial dataset readable and reject ordinary writes until validated resolution.

Implement in two parts:

1. Verification foundation: shared protocol/merge logic, authenticated encryption, immutable Drive transport, desktop/Android authorization probes and a Google setup wizard. Probes use fictional data and separate storage. They cannot modify financial records.
2. Product integration after the live authorization gate: transactional change capture, persistent outbox/inbox and conflict state, enrollment/recovery/generation handling, Sync now and complete conflict resolution in both apps.

Do not connect a transport that has not demonstrated same-project, cross-client `drive.file` access to financial data. An OAuth client ID or a successful sign-in alone does not pass this gate.

## Authorization

Use one Google Cloud project and OAuth consent application. Enable Drive API. Register a desktop OAuth client, an Android client with the actual application ID/signing SHA-1, and a web client for Android native identity. Request only `https://www.googleapis.com/auth/drive.file`.

Desktop opens the system browser and receives an authorization code on a random loopback port. Bind to 127.0.0.1. Use PKCE S256 and random state, enforce callback path/method/state, and close the listener on success, cancellation or timeout. Exchange and refresh tokens through HTTPS. The verification command keeps tokens in memory.

Android uses Credential Manager and Google's AuthorizationClient through the maintained `react-native-nitro-google-signin` module. It obtains access tokens on the phone; no desktop server is required. Explicit sign-in and scope consent occur only from an owner action. Native token refresh is tested after consent. Cancelled or revoked authorization leaves local data untouched.

Verification uses a separate application ID ending `.driveprobe`. Register that ID for the probe. Register the normal application ID separately before product integration.

## Encrypted envelope

Use AES-256-GCM through maintained platform implementations: Node WebCrypto and Expo Crypto's native AES API. Use a 32-byte random recovery secret, 12-byte fresh cryptographic nonce and 16-byte authentication tag. Do not use a password as an encryption key, and do not use randomness that can fall back to Math.random.

Envelope format 1 contains only `version`, `algorithm`, `datasetId`, `generationId`, `batchId`, `nonce`, and `ciphertext`. Encode binary fields as lowercase hex. Authenticate the exact canonical header, including all identities, as GCM additional authenticated data. Ciphertext includes the tag. The encrypted plaintext repeats the identities; verify them after authentication. Reject unsupported versions, altered metadata, malformed encodings, incorrect key/nonce/tag lengths, wrong keys, truncated content and oversized payloads.

Generate and confirm separate retention of the recovery secret before desktop initialization can publish a financial dataset. Android imports that secret and stores its copy in SecureStore. Desktop product integration must verify OS keychain storage. Google sign-in cannot recover the secret. Secrets, OAuth tokens, provider credentials and secure-store contents never enter backups or synchronization records. Rotation requires a new key identity and generation, with explicit device re-enrollment; there is no silent key replacement.

## Immutable batches and ancestry

Probe batch format 1 has `id`, `datasetId`, `generationId`, `parents`, and `changes`. Product batch format 2 adds an encrypted `author` identity and positive `sequence`. Each instance retains a random author identity and advances its sequence in the same transaction that freezes a batch. Identical edits by different instances therefore have distinct batch IDs. Format 1 remains readable for the isolated probe.

A change contains a portable table, its complete key, and `rows`: one complete row, or a null deletion marker. Review dependencies have no primary key. Represent them as a complete row collection per month/account/check, retaining duplicates. Cash/price identities use account/instrument plus financial date. Account and instrument names do not identify rows.

The batch ID is the SHA-256 of its canonical body. Parent IDs are the complete observed frontier when the batch is frozen. Keep all batches and tombstones initially. Retry the same batch bytes and identity. Reject a reused identity with different content, duplicate keys within a batch, unsupported tables/columns, bad keys, ancestry cycles and excessive input sizes.

Merge only a complete causal closure. A missing parent means incomplete download, not permission to apply a subset. Reject cross-dataset/generation input. For each record, retain writes with no descendant write for that record. Concurrent surviving writes with different complete post-images are a conflict, including edit/delete. Exact matching post-images agree; keep every causal identity and head. This also avoids conflicts when independent financial changes produce the same review-invalidation state. Never choose by timestamp or combine fields. A resolution writes one whole record and cites every observed conflicting head. Concurrent resolutions are new concurrent writes and must be detected again.

Construct a candidate complete backup from the surviving records and validate it with the existing backup validator, including dependencies and complete transaction history. A structurally valid row is insufficient. Dependency conflicts, invalid sale histories, duplicate ISINs or reference collisions preserve the previous valid dataset. Preserve every desktop-only table and historical completion version.

## Drive discovery and retry

Use a visible app-managed Financial Life folder. Address the selected folder by ID after enrollment. Do not choose among duplicate folder names automatically. Batches have opaque names and encrypted content. A separate authenticated descriptor identifies the dataset and initial generation.

Allocate and persist a Drive file ID with files.generateIds before the first create. Reuse it after uncertain outcomes. On HTTP 409, read the existing content and accept it only if it exactly matches the intended immutable bytes and parent folder. Never overwrite a batch. Treat duplicate batch IDs with different bytes as corruption.

Read every listing page, including empty pages with nextPageToken. Reject incompleteSearch, malformed pages, repeated page tokens, cross-folder metadata, invalid envelopes and missing causal parents. A failed or partial download cannot change the active financial dataset or clear conflicts. Success reports only the causal closure observed in that operation; it does not claim every offline device is current.

## Authenticated control documents

Product generation descriptors contain format version, kind, dataset/generation identities, authenticated folder ID, required batch format, predecessor descriptor IDs and initial batch heads. Publication markers contain version, kind, dataset/generation identities, generation descriptor ID, author identity, committed heads and a resolution flag. Their IDs hash their canonical bodies. They have a separate AES-GCM envelope whose authenticated header includes kind and document ID. Apply the same key, nonce, tag, strict-field and size rules as batch encryption.

Upload every batch in a segmented operation before publishing its immutable frontier marker. Downloaders reconcile only complete causal closures reachable from published frontiers and their own frozen edits. An uploaded batch without its marker cannot expose part of a financial operation. Generation descriptors similarly become visible only after initial batches exist.

## Durable product integration

This section defines the second part; it is not activated by the probe.

Capture portable-table writes in the same SQLite transaction as financial changes. Use table primary keys and post-images/tombstones. Exclude operational sync tables and all secrets. Freeze journal entries and causal parents into a stable outbox batch atomically. Changes made during upload remain in the next batch. Persist allocated remote IDs and encrypted bytes before upload.

Persist incoming batches and detected conflicts before reporting them. Stage a candidate in a separate SQLite database, validate it, then apply its portable tables and causal state in one transaction. Do not use the user-facing backup restore path for ordinary merges: it rotates recovery and resets generation. Suppress capture while applying accepted remote writes, and preserve local device identity/outbox.

Persist a financial read-only state for record, dependency or generation conflicts. Enforce it at mutation interfaces and SQL boundaries, including imports, quote saves and writes from report/review reads. Reading uses a consistent last-valid view; required recovery, sync retry and export remain available. Resolution is a guarded exception with a fresh frontier token and full validation.

A manual backup restore remains a local replacement with a recovery copy. Before publishing it, require explicit confirmation and create a new generation descriptor that references the previous generation. Old-generation devices preserve their dataset and pending outbox and must explicitly join. Concurrent descriptors are a generation conflict; never choose one by time or file listing order.

## Verification matrix

Foundation: native/Node encryption interoperability, AAD tampering, wrong key, truncation, malformed version, independent changes, edit/edit, edit/delete, concurrent resolutions, missing parents, cycles, duplicate retries, dependency/history validation, Drive paging/partial listings and uncertain-create retry.

Live gate: desktop creates an encrypted fictional challenge; Android lists/downloads/decrypts it and creates an encrypted reply in the same app-created folder with drive.file; desktop reads/decrypts the reply. Test refresh, cancellation and revocation. Verify native SecureStore persistence and desktop keychain before financial onboarding.

Product: simultaneous uploads, process death at journal/freeze/upload/apply boundaries, stale resolution tokens, conflict read-only mode after restart, all mutation entry points, full desktop/mobile round trip, generation resets and concurrent resets, recovery on a replacement device and absent secrets in backups/logs.

## Primary sources checked 2026-11-30

- [Expo native Google authentication](https://docs.expo.dev/guides/google-authentication/)
- [Native sign-in and Google API scopes](https://react-native-nitro-google-sign-in.github.io/docs/guide/usage/)
- [Google desktop OAuth and PKCE](https://developers.google.com/identity/protocols/oauth2/native-app)
- [Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- [Drive generated file IDs](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/generateIds)
- [Drive list pagination and incompleteSearch](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/list)
- [Expo AES-GCM](https://docs.expo.dev/versions/latest/sdk/crypto/)


## Foundation limits and native configuration

The verification foundation accepts 2 MiB plaintext batches, at most 10,000 changes per batch and 2,048 batches per reconciliation. Hex-encoded encrypted uploads fit Drive's 5 MiB multipart class. Product integration must segment journal batches and initial enrollment data before these bounds are exceeded. Reaching a bound is an error that preserves local data, never permission to truncate history.

Native sign-in 2.3.1 requires an iOS scheme in its config plugin even for an Android-only build. Inspection confirms its non-Firebase plugin changes only iOS configuration. The Android-only explicit-client-ID probe therefore uses native autolinking without that plugin. Do not fabricate an iOS client ID or add Firebase solely to bypass the plugin check. Revisit this if iOS support is added.
