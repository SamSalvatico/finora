# Migrate disposal tax settings

This procedure migrates a complete Vault In Time JSON backup. It preserves saved transactions, settlements, prices, cash, income, review evidence, and import history. It replaces the legacy rates with dated instrument settings.

Run the rehearsal before the live cutover. Use fictional data and a separate desktop database.

```sh
node --test tests/disposal-tax-migration.test.ts
```

## Reconcile devices and make backups

1. Stop entering records on all devices.
2. On Android, open **Settings → Import & export** and export the complete dataset. Keep this copy if Android has unsent edits.
3. On the existing builds, select **Sync now** on Android, then on desktop, then on Android again. Resolve any sync conflicts. Check that the latest Android edits are visible on desktop and that both devices show zero pending records and batches. If a device cannot sync, compare its backup against desktop and reconcile its edits before continuing.
4. Turn off **Automatic sync** on all devices. Close Android until desktop verification is complete.
5. On desktop, download a complete backup from **Settings → Backup and restore**. Store the file and a second copy in private locations. Keep the existing sync recovery secret separately. Both JSON copies contain unencrypted financial records.

## Preview and convert the backup

Run the commands from the updated checkout with the project dependencies installed. Use your actual backup paths.

```sh
node scripts/migrate-disposal-tax.mjs preview '/private/path/original.json'
```

Check the record counts, the affected instruments for each asset-type rate, and the instrument overrides. Keep the preview token. The preview leaves the file unchanged.

For each listed asset type, choose `carry` to copy its legacy rate to the affected instruments as a manual rate, or choose `default` to use the new shared rules. Instrument overrides always become manual rates, including a rate of 0%. Each migrated setting starts at `0001-01-01` to cover the same historical dates as the legacy rate. Existing later settings stay in effect for their dates.

For example, if the preview lists only ETF and Bond rates, this command carries the ETF rate and switches the affected bonds to the shared rules.

```sh
node scripts/migrate-disposal-tax.mjs apply '/private/path/original.json' \
  '/private/path/migrated.json' PREVIEW_TOKEN etf=carry bond=default
```

Supply one choice for each listed rate. The command checks the original backup against the preview token and validates the result before creating the output file. Use a new file name.

## Verify desktop

1. Install or build the updated desktop app. Keep **Automatic sync** off.
2. In **Settings → Backup and restore**, select the migrated file and choose **Preview replacement**. Compare the record counts against the migration preview. The legacy rate tables are now empty, and dated instrument tax settings appear.
3. Select **Replace dataset** only after you confirm the preview. Keep the original backup available.
4. Check the latest edits from Android, representative holdings, cash balances, transactions, income, and review evidence. The restore refreshes current review status using the destination's settings and date. Compare the retained review versions when you check historical evidence.
5. Declare Italy in **Settings** if it is your tax residence. Inspect an instrument with a migrated override and an instrument affected by each asset-type choice. Check the historical sale or redemption in Instrument Details. Enter required tax inputs for the applicable date when the estimate identifies a missing input.

If any check fails, keep Android disconnected and restore the original complete backup. A previous app build needs a compatible database or the original portable backup in a separate database.

## Reconnect Android

1. If your dataset uses sync, open desktop sync settings after verification. Select **Preview publishing local dataset** under **Replacement generation**. Confirm the counts and publish the verified desktop dataset as a new generation.
2. Confirm that desktop completes the exchange. Keep the Android backup from the reconciliation step.
3. Reinstall the updated Android build. In sync settings, sign in with the same Google account and select **Sync now**. Unlock the discovered dataset with the existing recovery secret. If Android asks for replacement confirmation, review the counts and confirm the new generation.
4. On Android, check the last reconciled edit, a migrated tax setting, and a saved disposal estimate. Confirm that both devices are up to date before enabling **Automatic sync** again.
5. If you use offline transfer, import the verified desktop backup through Android **Import & export** instead of signing in.

If a problem appears after publication, keep both backups. Restore the verified copy on desktop, then publish a new replacement generation and reconnect Android again.
