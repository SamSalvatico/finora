# Back up and restore your records

Use a JSON backup to keep a copy of your records or move them to another Vault In Time installation. It includes your financial history, sale tax rates, and saved planning and review data. Vault In Time keeps credentials and device settings outside the backup.

Keep the backup private. The JSON file contains unencrypted financial data.

## Download a backup

1. Open **Settings**.
2. Find **Backup and restore**.
3. Select **Download backup**.
4. Confirm your app PIN.
5. Find the JSON file in your browser downloads.
6. Save a copy in a private location.

## Restore a backup

A restore replaces the entire dataset. An empty backup removes all current financial records. Download a current backup before you restore.

1. Open **Settings → Backup and restore**.
2. Choose the JSON file under **Select backup**.
3. Select **Preview replacement**.
4. Review the record counts and warnings.
5. Select the confirmation checkbox when you are ready to replace the dataset.
6. Select **Replace dataset**.
7. Confirm your app PIN.

If your current data changes after the preview, preview the file again. If the connection fails, check the operation result before you retry. If Vault In Time asks you to select the original file again, select the same file.

Vault In Time accepts backup format 1 and files up to 64 MiB. It leaves the current records in place if the replacement fails.

Restore new backups on a Vault In Time build that supports sale tax settings. When you restore a backup created before sale tax settings were available, the restored rates start unset.

## Restore the previous dataset

Vault In Time keeps one local recovery copy of the dataset from before the last successful replacement. It keeps this copy after a restart.

Select **Restore recovery copy**. Follow the same preview and confirmation procedure. A downloaded backup does not include that recovery copy.
