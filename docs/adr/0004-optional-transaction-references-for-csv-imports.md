# Use optional transaction references for recurring CSV imports

Transaction CSV rows may carry a user-supplied transaction reference, unique within an account, rather than requiring one or using equal financial values as proof of identity. A supplied reference with unchanged contents is skipped on re-import; changed contents cause a conflict. Keeping the reference optional allows migration from historical spreadsheets without stable source identifiers while preserving reliable repeat detection when users provide them; identical purchases can still be separate transactions.

Without a reference, matching financial details are only a potential duplicate: preview requires an explicit skip-or-keep decision. This accepts extra review for reference-free imports in exchange for allowing both historical migration and legitimate identical transactions.

References remain attached when transaction details are edited, are visible and editable in the transaction editor, and stay unique within the account. A later import using the same reference with changed contents, including a changed note, requires explicit correction rather than overwriting the edited transaction.
