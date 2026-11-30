# Encrypted multi-device synchronization

Allow desktop and mobile to edit offline between explicit Sync now operations, using Google Drive as the first shared destination. Preserve independent changes, detect conflicting edits and delete-versus-edit cases, and retain both versions until manual resolution rather than selecting by device timestamp. Validate combined financial data before applying it.

Preserve the full dataset, including desktop-only records and evidence. Refuse synchronization when a newer format cannot be safely preserved. Encrypt financial data before upload and keep credentials local. Generate a strong recovery secret once, require confirmation that it was saved separately, and store each device's copy using secure storage; Google sign-in alone does not recover it. The encryption mechanism remains to be designed.

Use a visible app-managed Financial Life folder in Drive, separate from manual JSON backups. Initially support one synchronized dataset, initialized from desktop and downloaded by mobile. Connecting a device that already has data requires an explicit choice and a recovery copy. Both apps provide complete-record conflict comparison, version selection, and corrected-record entry, with linked financial records validated together.

Synchronization is separate from ADR 0010 backup restore. Explicit JSON file import/export remains the initial folder workflow; restore still replaces the local dataset with validation, confirmation, and a recovery copy. A restored dataset requires an explicit decision before it can replace shared data. The synchronization protocol, concurrency handling, and metadata remain to be designed.

Use separate encrypted change batches with stable identities, change history, and deletion markers instead of replacing one shared content file. Retries must not duplicate changes. Initially retain history without automatic pruning. On detection of conflicts, keep all financial screens within the app's scope readable but block ordinary financial mutations until resolution. Permit validated conflict resolution and required recovery controls. Persist read-only mode across restart and enforce it at mutation interfaces as well as in the UI.

Publishing a restored backup starts a new synchronization generation after explicit confirmation. Other devices preserve their local data and must explicitly join the restored dataset. Never silently discard their pending edits or apply those edits to the restored generation.
