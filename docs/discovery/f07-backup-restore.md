# F07 Backup and restore discovery

Status: Discovery complete; ready for implementation planning.
Started and approved on 2026-11-29 using `grill-with-docs`, after F06 final confirmation.
Feature tracker: [F07](../planned-features.md#f07-backup-and-restore).

## Requested behavior

Provide a simple, initially unencrypted backup that can be restored in another Financial Life instance.
Keep this session limited to discovery and documentation.

## Settled dependencies

F01–F06 discovery is approved. Approval does not establish that a feature is implemented.
F07 must consider data required by every approved feature.

- [F01](f01-realized-profit-loss.md): recorded transaction history determines realized profit/loss; calculated results change after corrections.
- [F02](f02-broker-cash-adjustment.md): cash snapshots and optional transaction-linked cash adjustments remain distinct.
- [F03](f03-investment-return-measurement.md): income receipts are separate records. Income CSV import remains approved.
- [F04](f04-allocation-targets-contribution-planner.md): persist targets and account selection, but not temporary simulations.
- [F05](f05-bond-maturity-coupon-calendar.md): schedules, quantity reference dates, overrides, receipt states, notes, and actual-record links are retained data. Schedule CSV import is deferred.
- [F06](f06-monthly-review-workspace.md): retain draft reviews, statement evidence, exceptions, check decisions, and completed review versions.
- F06 completion evidence survives changes or deletion of its referenced financial records. Historical evidence is distinct from a current valid actual-record link.

## Agreed requirements

The user confirmed Q1–Q4 in round 1, Q5–Q8 in round 2, Q9–Q12 in round 3, and Q13–Q14 in round 4.
The user approved the consolidated requirements in Q15, round 5.

### Q1 Data coverage

Include the complete retained financial dataset, including data required by F01–F06.
Include accounts, instruments, classifications, transactions, cash snapshots, prices, income, cash-adjustment links, allocation targets and account selections, bond schedules and confirmations, and monthly reviews.
Preserve notes, dates, references, exact decimal values, relationships, draft reviews, exceptions, and every retained completion version.
Include closed accounts and fully disposed holdings.
Recalculate reports from restored source data. Preserve historical review evidence as recorded.

### Q2 Portable format

Use one unencrypted JSON file with an explicit backup-format version.
Include creation time and source application version.
Represent financial decimals without precision loss.
Restore through the application without database tools or access to the original machine.
Supported version rules are defined in Q5.

### Q3 Replacement or merge

Restore by replacing the destination's complete financial dataset.
Support empty and populated destination instances.
Preview the replacement and require explicit confirmation before changing data.
Merge, selective restore, and combining multiple backups are deferred.
Failure recovery is defined in Q7 and Q8.

### Q4 Settings and operational history

Preserve portable user settings, duplicate-prevention history, and retained price-fetch results that affect future imports or provider requests.
Exclude API keys, machine paths, network ports, temporary previews, and unsaved form inputs.
Keep destination credentials and deployment configuration unchanged.
Show relevant configuration differences, such as observation-age limits, in the restore preview.

The portable-data and replacement boundary is recorded in [ADR 0010](../adr/0010-portable-full-dataset-backups.md).

### Q5 Version compatibility

Determine compatibility from the backup format and supported data sections, not identical application versions.
Accept the current format and explicitly supported older formats through validated conversion.
Reject newer or unsupported formats and data the destination cannot represent.
Do not silently omit unsupported feature data.
Show a clear reason for incompatibility and any required application upgrade.

### Q6 Validation

Validate the entire backup before changing destination data.
Check structure, required sections, identifiers, dates, decimals, duplicate identities, relationships, and applicable domain rules.
Report errors without skipping records or silently repairing them.
Preserve valid incomplete data: missing prices, incomplete bond schedules, unresolved statement positions, and accepted review exceptions.
Permit historical review references to deleted records. Active financial links must satisfy their feature's rules.

### Q7 Consistency and interrupted operations

Capture one consistent saved state when creating a backup.
Do not mix records from different moments.
Apply the complete restore replacement or leave the destination unchanged.
Prevent conflicting financial writes while replacement is applied.
A failure, browser closure, or application restart must not expose a partially restored dataset.
On reopening, show whether replacement succeeded or the original dataset remains.
Retrying an uncertain operation must not create duplicates.

### Q8 Recovery after a successful replacement

Retain one local recovery copy of the destination's previous dataset.
Create and validate it before replacement; stop if that fails.
Keep the dataset from before the most recent successful replacement available across restarts.
A failed replacement must preserve any existing recovery copy.
Restore the recovery copy through the same validation, preview, and explicit confirmation as an uploaded backup.
A multi-version recovery archive is deferred.

### Q9 Backup controls

Provide manual controls in Settings → Backup and restore: Download backup, Select backup, and Restore recovery copy.
Use a dated filename and state that the file contains unencrypted personal financial data.
Scheduled backups and cloud integrations are deferred.
Exclude the local recovery copy and temporary restore-operation state from downloaded backups.
Do not include nested recovery archives.

### Q10 Restore preview

Show what will replace the current dataset.
Include backup creation time, source application version, format compatibility, any conversion, incoming and destination record counts by type, incomplete-data warnings, and relevant configuration differences.
State clearly that destination data will be replaced.
If the selected file or destination data changes after preview, stop and require a new preview before confirmation.

### Q11 Identity, dates, and open tabs

Preserve record identifiers, relationship links, transaction order, calendar dates, and timestamps.
Do not shift financial dates across time zones.
After replacement, invalidate operations prepared against the replaced dataset, including old import previews, price-save previews, and pending saves across tabs.
Refresh displayed data and require fresh previews where applicable.
Do not automatically submit an unsaved form from the replaced dataset.
Preserve durable import history as history, including historical results that reference subsequently deleted records.

### Q12 Review validity and external services

Restore historical review completion versions unchanged.
Reassess current review status against destination behavior.
If destination configuration or calculations change a relevant checked result, mark the affected current review Needs review.
Do not reset every review merely because restoration occurred.
Restore using saved data without requiring a provider API key or network fetch.
Do not fetch new prices, invent financial records, or automatically confirm bond receipts during restoration.

### Q13 Empty backups

Allow a valid backup containing an empty financial dataset to be restored.
Distinguish valid empty data from a missing, truncated, or invalid file.
If the destination contains data, explicitly state that replacement will remove that data.
Require explicit confirmation and retain the previous dataset as the recovery copy.

### Q14 Integrity and download failures

Include an integrity checksum in every backup and validate the backup before offering it for download.
Verify the checksum and full validation rules before restore.
Reject damaged or edited files rather than attempting repairs.
Manual editing of backup files is outside the supported workflow.
The checksum detects accidental corruption; it does not encrypt the file or prove who created it.
If generation or transfer fails, report the failure and allow retry without changing financial data.
Do not claim that a complete backup was saved.
If source data cannot produce a valid restorable backup, report the problem without silently omitting records.

## Replacement and recovery contract

The restore preview describes both the incoming dataset and the destination data that will be replaced.
Changes to either dataset invalidate the preview and require a new preview before confirmation.
Validation errors block the complete restore. Valid incomplete records remain available without invented values.
Historical review evidence and historical import results can refer to deleted records; active financial links must meet their domain rules.

Before replacement, create and validate a recovery copy of the current destination dataset.
Commit the complete replacement and its previous-dataset recovery copy, or keep the original dataset and existing recovery copy.
Conflicting writes must not invalidate that boundary.
After interruption, report the durable outcome and expose either the original dataset or the complete restored dataset.
Retrying the same uncertain operation must not create another replacement or overwrite its previous-dataset recovery copy.

Restoring a recovery copy uses the same workflow as an uploaded backup.
After a successful recovery restore, retain the dataset that it replaced as the new recovery copy.
Keep only the dataset before the most recent successful replacement, not an archive of all replacements.
Portable downloads exclude this instance-local recovery copy and temporary restore-operation state.

## Coverage inventory

Repository inspection found the following current retained data and approved future data.
This inventory informs coverage; it does not prescribe implementation steps or a JSON schema.

| Area | Required retained data |
| --- | --- |
| Accounts and instruments | Stable identities, names, institution, account type and tracking dates, cash-tracking choice, instrument identifiers, classifications, quotation convention, default broker, market, pricing listing, and quotation confirmation. |
| Financial history | Transactions, within-day order, fees, settlement totals, notes, references, cash snapshots, price observations, income, and linked cash adjustments. |
| Operational history | Durable import/save retry identities and results, plus retained price-fetch results used for reuse and date-spacing decisions. |
| Allocation planning | Saved targets and selected accounts; temporary contribution simulations are excluded under F04. |
| Bond calendar | Schedule rows, gross or unknown amounts, amount basis, dates/types/notes, reference dates, account overrides, receipt decisions/reasons, actual-record links, and review state. |
| Monthly reviews | Draft progress, statement evidence, balance and issue dates, notes, unresolved positions, completeness decisions, checks, exceptions, review states, completion times, and every retained completion version. |
| Settings | Portable user settings; relevant source configuration values for comparison without exporting secrets or replacing destination deployment configuration. |

Current persistence uses SQLite. Seven current migrations define financial records, import receipts, and price-provider state.
No complete dataset export or backup/restore workflow was found.
Current report/table controls and unsaved entry/import forms use temporary browser state, not retained user preferences.
The current observation-age limit and provider date-spacing limit come from instance configuration outside the database.
Record those relevant nonsecret values for restore comparison; destination deployment settings remain local under Q4.

## Acceptance examples

- A backup taken on one machine can be selected in another Financial Life instance without accessing the original database file.
- Quantity 3.12345 retains all fractional digits. Notes, transaction references, and within-day ordering remain available after restore.
- Closed accounts and fully disposed holdings remain available for historical reports.
- A restored completed monthly review retains its earlier compared values even when the referenced transaction was subsequently deleted.
- Restoring into a populated destination replaces its financial dataset after explicit preview and confirmation; it does not merge datasets.
- Durable duplicate-prevention history and retained provider results survive restore, while temporary previews and unsaved entry forms do not.
- An API key and local database path are excluded. The destination keeps its own credentials and deployment configuration.
- Different source and destination observation-age limits appear in the restore preview rather than silently changing destination configuration.
- A different application version can restore a backup when its format and data sections are supported. Unsupported feature data blocks restore without dropping records.
- A malformed decimal, duplicate identity, or invalid active record link blocks the complete restore before destination data changes.
- A valid incomplete bond schedule, missing price, or unresolved statement position survives restore without invented values or repairs.
- A historical review reference to a deleted transaction remains valid evidence; a current cash-adjustment link to a nonexistent transaction is invalid.
- If financial writes occur during backup creation, the backup still represents one consistent saved state rather than a mixture of states.
- A failure before replacement completes leaves the original dataset available. Reopening after interruption reports whether the original or fully restored dataset is active.
- Retrying an uncertain restore does not duplicate transactions, income, schedules, or reviews.
- If recovery-copy creation or validation fails, restore does not replace the destination.
- After successful replacement, the previous dataset is recoverable across restart through the same preview and confirmation workflow.
- A subsequent failed replacement preserves the existing recovery copy from the most recent successful replacement.
- The backup controls provide a dated JSON download and identify its unencrypted personal financial content.
- A downloaded backup does not contain the instance's recovery copy or temporary restore-operation state.
- A restore preview shows incoming and destination counts, compatibility, conversion, incomplete-data warnings, and configuration differences.
- If another tab saves an income receipt after preview, restore stops and requires a fresh preview rather than replacing unseen changes.
- Restoring on a machine in another time zone preserves financial calendar dates, transaction order, and timestamps.
- An import or price-save preview prepared before replacement cannot commit afterward. Unsaved forms from the previous dataset are not submitted automatically.
- Historical import results that reference deleted records remain history; they are not treated as invalid active links.
- Restoring a completed review with unchanged checked results does not reopen it solely because of restore.
- A destination observation-age limit that changes a checked warning marks the affected current review Needs review while retaining its original completion evidence.
- Restore works without a price-provider API key and makes no external quote request or automatic bond receipt confirmation.
- A valid empty backup can replace a populated dataset only after a preview explicitly states that the destination data will be removed and the user confirms.
- An empty JSON object or truncated file is not a valid empty backup and cannot replace destination data.
- Changing a financial amount in a backup without updating its integrity information causes restore rejection before any destination data changes.
- An integrity-valid file with an invalid active relationship still fails full validation; the checksum alone does not establish validity.
- A backup-generation or transfer failure reports failure and permits retry without changing financial records or claiming that a complete backup was saved.
- Invalid source data blocks generation of a valid restorable backup instead of producing an apparently complete file with omitted records.
- Replacing dataset A with B retains A as the recovery copy. A failed attempt to replace B with C keeps B active and A recoverable.
- Retrying the same uncertain successful A-to-B operation reports its outcome and preserves recovery copy A rather than replacing that copy with B.
- Restoring recovery copy A over B retains B as the new recovery copy. No multi-version archive is created.

## Explicit limitations

- Backups are unencrypted JSON files.
- Merge, selective restore, and combining multiple backups are deferred.
- Credentials, deployment configuration, temporary previews, and unsaved form inputs are not restored.
- Derived reports are recalculated rather than stored as authoritative results.
- Only the current and explicitly supported older backup formats are accepted. Unsupported data is not partially restored.
- A multi-version recovery archive is deferred; retain one local recovery copy.
- Scheduled backups and cloud integrations are deferred.
- Portable backups do not include nested recovery copies or temporary restore-operation state.
- Restore uses saved data and does not refresh market prices or confirm expected payments.
- Manual editing of backup files is outside the supported workflow. The integrity checksum does not provide encryption or proof of authorship.
- The local recovery copy belongs to its destination instance and is excluded from portable downloads.
- Reports are calculated by the destination application. Historical completion evidence remains unchanged, and relevant differences require current review.
- Approved feature coverage does not establish that those features are implemented.

## Final confirmation

The user confirmed the consolidated requirements in Q15 on 2026-11-29.
All interview questions and the final shared-understanding review are complete.
F07 is ready for implementation planning. This session contains discovery and documentation only.
F06 and F07 discovery are both approved and complete.
