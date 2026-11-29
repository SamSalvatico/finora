# F01–F07 final integration verification

All seven approved features are implemented and integrated into `codex/reports-charts` in the requested repository. No push was made.

## Commit record

| Feature | Commit | Implementation evidence |
| --- | --- | --- |
| F01 realized profit/loss | `f6e893f` | [F01](f01.md) |
| F02 optional broker cash adjustments | `98b44ec` | [F02](f02.md) |
| F03 income and investment returns | `6f88587` | [F03](f03.md) |
| F04 allocation targets and contribution planning | `1029699` | [F04](f04.md) |
| F05 bond schedules and receipt confirmations | `59bfca5` | [F05](f05.md) |
| F06 monthly review and completion evidence | `5c78951` | [F06](f06.md) |
| F07 complete backup and restore | `40cf089` | [F07](f07.md) |

Correction `8c7a7cb` fixes restoration of a retained current-month review around local month rollover. Its regression preserves exact data and historical versions. Public month-selection and completion rules stay unchanged.

Each feature and correction commit had an immediate successful TokenSave sync in its checkout. The requested checkout was fast-forwarded locally and synced after each integration. The final verification commit's sync is recorded in the retained task ledger.

## Verification in the requested checkout

- `npm test`: **227 passed, zero failed**.
- `npm run typecheck`: **passed**.
- Production build: **passed** through the Playwright web-server command.
- Final browser verification with the preserved desktop UI: **98 passed, zero failed, 2.9 minutes**.
- Focused compatibility verification: **2 passed, zero failed, 4.0 seconds**. Compatibility type checking also passed.

The browser configuration mirrors the repository configuration, uses port `3106`, and creates a new temporary SQLite database. Its command is `npx playwright test --config /private/tmp/financial-life-f01-f07/final-original-playwright.config.ts`.

The first integrated browser run passed 96 checks and failed two test setup checks. One isolated context hardcoded port `3100`. One desktop test probed its editor before dataset bootstrap completed. The corrections use Playwright's configured URL and an explicit workspace readiness wait. All financial, date, keyboard, and stale-form assertions remain intact.

The passing full run includes all four preserved desktop workflows. Selected transaction and Reports captures were inspected at 1440px and 1280px. Final Backup and Review mobile captures were inspected at 390px. Financial labels, confirmation controls, exact-value comparisons, and contained table scrolling remain readable.

Per-feature verification includes genuine version-seven upgrades and reopen checks; exact settlement and quantity calculations; cash, income, and forecast independence; immutable review versions; all 20 portable tables populated during exact backup round trips; large HTTP backups; process termination during restore; recovery rotation; safe retries; and stale previews and forms across tabs.

Independent feature reviews and a fresh whole-branch review passed after their findings were corrected. The final reviewer also checked the preserved UI merge and the two test compatibility corrections. No unresolved source, documentation, or inspected-render finding remains.

## Preserved work

The pre-existing desktop refinements remain uncommitted. The feature commits contain no part of that UI work. Entry retains both optional disclosure state and F02 cash preview/retry state. Reports retains its desktop composition and the current calculated-cash explanation. Both feature styles and desktop styles remain present.

`client/DateInput.tsx` and `client/useDesktop.ts` retain their original bytes. The untracked desktop test retains all original content plus one readiness await. Its exact original file, before/after hashes, and one-line compatibility patch are retained with the task evidence. The file remains untracked.

The prior exact-date-selector correction is now required by Calendar and is included in F05. The final integration-test commit retains its original formatting. This changes commit attribution only.

Preservation stashes `f16c40c`, `83a7164`, and `d74d9f0` remain available. No stash or isolated checkout was deleted.

## Limits and evidence

Approved deferrals remain unchanged. F05 schedule CSV import is deferred; F03 income CSV import is implemented. Statement files, PDF extraction, automatic matching, scheduled/cloud backups, selective restore, and backup encryption remain outside this version. F03 returns can be unavailable when uniqueness or numerical stability cannot be certified. Format 1 is the first supported backup format. Backup HTTP bodies have a 64 MiB limit.

Detailed reports, logs, review records, rendered evidence, and the orchestration ledger are retained under `/private/tmp/financial-life-f01-f07/` and the ignored `.worktrees/f01-f07-checkpoint/` directory. Final logs are `final-integrated-unit.log`, `final-integrated-typecheck.log`, `final-original-final-browser.log`, `final-original-focused-browser.log`, and `final-original-compat-typecheck.log`. Passing rendered evidence is in `final-original-final-results/`. Earlier failed runs remain separate from passing verification.
