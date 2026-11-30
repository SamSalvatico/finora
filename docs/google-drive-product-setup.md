# Google Drive sync setup and delivery

The desktop/phone Drive probe, cancellation, and revocation checks are complete. Do not repeat those checks.

## Register the financial Android app

Use the same Google Cloud project as the existing desktop and web OAuth clients. The probe registration does not cover the financial app.

1. Open Google Cloud Console. Select that project.
2. Open **Google Auth platform → Clients → Create client**.
3. Select **Android**. Use a name such as `Financial Life personal Android`.
4. Enter package name `app.financiallife.companion`.
5. Enter this SHA-1 fingerprint from the existing personal signing certificate:

   `9E:07:9D:B4:D9:4F:2B:BF:C1:DB:58:62:F8:75:61:AC:DA:DA:73:B7`

6. Create the client. Keep the existing desktop, web, and probe clients.
7. If the consent app is in Testing, keep the owner's Google account in its test-user list. The Drive API must remain enabled.

Google documents the [Android package and SHA-1 client fields](https://developers.google.com/workspace/guides/create-credentials). This app obtains the existing web client ID from the desktop connection file. Do not paste an Android client ID into that file. No Firebase project, client secret in the APK, or new signing key is needed.

The APK public signing certificate SHA-256 is:

`f14e80d43781105891cebe7019c51b57ae3746d31eda334ba270e0ea6fcb40ee`

To verify the public certificate locally:

```sh
"$ANDROID_HOME/build-tools/37.0.0/apksigner" verify --print-certs apps/mobile/artifacts/financial-life.apk
```

## Connect when ready

No personal financial dataset has been enrolled by development or tests. Enrollment uploads the chosen desktop dataset after explicit confirmation.

1. Start the desktop app. Open **Sync** and choose **Sign in to Google**.
2. Choose **Prepare desktop enrollment**. Save the complete recovery secret in a private password manager or another private location.
3. Confirm separate retention and enter the last eight characters. Choose **Confirm retention and publish**.
4. Export the connection file. Transfer it to the phone separately from the recovery secret.
5. Install the signed financial APK as an update to the existing app. Do not uninstall the old app; uninstalling removes local records and secure storage.
6. On Android, open **Sync**. Choose the desktop connection file and enter the recovery secret.
7. Sign in to the same Google account. Choose **Preview shared dataset**.
8. Review all table counts. Confirm retention of a recovery copy and replacement of the phone dataset. Existing phone edits are retained in that copy; they are not merged during initial connection.
9. Choose **Sync now** after edits on either device. There is no scheduled sync.

Google sign-in cannot recover a lost encryption secret. Financial JSON exports are unencrypted. Connection files contain no financial records or recovery secret.

## Conflict and recovery controls

During a conflict, financial views and exports remain available. Ordinary edits, imports, and quote saves are disabled. In Sync, review every complete record version, including null deletion versions. Select versions or enter complete record corrections as JSON. Include linked corrections together. Validation covers the complete financial dataset before resolution commits. A failed correction stays in the screen; export the draft before closing or restarting the app. Refresh current conflicts after a stale-frontier error, review them, and submit the retained correction again.

A manual JSON restore is separate. After a restore, Sync requires an explicit choice to publish a replacement generation or join shared data. Replacement previews show incoming counts and require confirmation. Sync recovery copies retain the previous financial dataset and pending replica state locally. Recovery export contains financial records; it does not contain the encryption key or OAuth credentials.

## Owner checks that remain

The normal package's Google registration and physical-device flow require owner participation. Emulator evidence cannot establish native Google authorization for the owner's normal package.

1. After registration, install the delivered APK on the Pixel. Confirm the offline records remain readable before connection.
2. Use an isolated fictional desktop database for the first financial-app connection. If the phone has records, first export its complete JSON backup and retain it privately. Confirm the 20-table preview, explicit replacement, and recovery export on the normal app.
3. Make independent fictional edits on both devices. Sync each device, then sync the first device again. Confirm convergence.
4. Make conflicting edits to one complete record. Sync both. Confirm read-only financial browsing, blocked saves/imports/quote saves, and persistence after force-stop/reopen.
5. Resolve the record, sync both devices, and confirm ordinary editing returns. Confirm recovery export and a disconnected Sync now preserve records and pending changes.
6. Check Android dark theme, enlarged text, keyboard, system Back, and file sharing on the Pixel.

These checks exercise the financial interface. The completed probe cancellation and revocation checks do not need to be repeated. Do not enroll personal records until the owner chooses to do so.

## Requested future simplification

The owner requested [one-click setup and sync from desktop or Android](drive-sync-simplification-request.md). This is a future change. The setup instructions above describe the current implementation.
