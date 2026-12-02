# Local app access review and verification

Branch: `codex/local-app-access`. Worktree: `/Users/samuelesalvatico/.paseo/worktrees/2x9zgocz/local-app-access`. The approved design and native execution method were retained. No merge or push was authorized or performed.

## Independent review

The first independent review stopped at the owner's requested checkpoint. It was incomplete and did not approve the branch. Its two Important findings were reproduced and fixed in `bafd512`: duplicate standalone access authorities and lost Lock now intent after delivery failure.

One fresh independent reviewer, `gpt-6.2-astra`, completed the whole branch at `bafd512`. The reviewer inspected all 99 changed files in separate passes against the approved spec, plan, ADR, and ledger. No implementation was delegated. The verdict was **With fixes**, with no Critical findings, six Important findings, and five Minors. The reviewer's focused Node run passed 24/24. This was the complete review, not a second review of the checkpoint findings alone.

The API boundary, serialized credential revision checks, sensitive-action admission checks, and real packaged/Vite tests were identified as strengths. All Important findings entered one implementation fix pass. Each fix has a failing regression and passing verification. No second independent review was requested: the execution workflow uses the regression tests and full suites to verify that pass.

## Important findings and fixes

| Finding | Final behavior and evidence |
| --- | --- |
| Stalled presence can leave financial records visible indefinitely | The API returns `validForMs`. The client measures that duration from request start with `performance.now()`, covers on lease expiry, rejects expired late responses, coalesces heartbeats, and preserves explicit hidden reports. Deferred-presence, calendar-jump, late-status, and hidden-transition tests failed first and then passed. |
| Lock intent depends on writable shared storage | Intent stays in memory and travels in cross-tab notifications. A non-secret session cookie preserves it across reload when localStorage is blocked or full. Confirmation clears only the matching intent. Node quota and real-browser quota/disabled-storage/shared-tab/reload tests failed first and then passed. |
| Storage failure crashes the UI or silently blocks restore | App and Settings tolerate denied reads. Restore shows an actionable error before sending a replacement if its receipt cannot be retained. Real browser tests failed first and then passed. |
| Configured database symlinks break setup and recovery | The API owner and local command use the same canonical database-path resolution. A real setup-and-recovery test using the configured symlink failed first and then passed. |
| Hard-linked filenames can create independent owners | Startup rejects a database with multiple hard links before opening the ownership sidecar or financial connection. A real second-process test failed first and then passed for both linked names. |
| Default HTTP port breaks Host validation | The listener allowlist uses normalized URL hosts for loopback and localhost. The original calculation was reproduced as a 403 through the real request policy. The final request-policy regression passes without privileged port binding. |

Exclusive ownership uses a separate SQLite transaction and an OS file lock. It does not lock the financial database against accepted writes. Ownership remains held until graceful server close completes. Tests cover a competing standalone process, symlink aliases, restart after SIGKILL, and existing launcher ownership.

## Deferred Minors

These findings do not expose financial records or admit unauthorized replacements. They remain open under the execution workflow's Minor deferral rule.

1. An old request's delayed `401/app_locked` can cover a newly unlocked tab before its epoch check. Drafts remain intact; another unlock may be needed. Reproduced with the real request helper.
2. A stale closed-tab visibility report can shorten another tab's all-hidden grace. The reviewer measured eight seconds of grace. Drafts remain intact; another unlock may be needed.
3. A tab returning near the 30-second deadline can expire before its next visible heartbeat. Another unlock may be needed.
4. A corrupt credential can show a reset heading with first-setup instructions. Explicit local recovery works, but the instructions can confuse the owner.
5. A rejected restore PIN can clear its preview and describe an unknown result before admission. No replacement occurs. The owner must check or prepare again.

## Rulings in order

1. Task 3's packaged financial smoke test moved to Task 4 because it needed the trusted setup command. Cost if wrong: incomplete packaging verification until Task 4. The later packaged test passed.
2. Focused Playwright checks use `pnpm exec playwright test`. The plan's literal `pnpm test:e2e -- ...` does not apply the filters. Cost if wrong: wider test execution. The bare full-suite command remains `pnpm test:e2e`.
3. The existing Vite `changeOrigin` configuration was retained because the real proxy test verifies cookie, Origin, setup binding, and CSRF behavior. Cost if wrong: development access can fail; production access remains enforced.
4. The original client-expiry ruling relied only on API rejection and presence responses to avoid financial calendar clock changes. Its stated cost was up to five seconds of display lag. The independent review proved that a stalled request made that cost unbounded. This ruling was superseded.
5. The replacement ruling uses server durations and a request-start monotonic watchdog. It preserves financial date behavior and bounds display time without a network response. Cost if wrong: premature or delayed UI cover; API admission deadlines remain authoritative.
6. Finder's actual default-browser handoff remains a manual release check. The unsigned local pilot can be retained without claiming that interaction was verified. Cost if wrong: launcher opening can fail on the target machine.
7. Live Google consent remains a manual release check with distributor configuration and an owner account. Cost if wrong: Drive connection can fail; offline use remains available.
8. Physical macOS 13.5 behavior remains a manual release check. Cost if wrong: compatibility failure on that hardware despite current native tests.
9. Compromised OS accounts and copied unencrypted databases remain outside the approved protection boundary. Stored files rely on OS permissions and disk encryption. Cost if wrong: copied financial records can be disclosed.
10. Simultaneous distinct installations on the same loopback hostname remain outside the ADR's one-local-database-per-owner-per-device scope. Competing processes on the same dataset are covered. Cost if wrong: distinct installations can replace each other's browser cookie and require another unlock.

## Verification

Final checks run sequentially to avoid shared `dist/client` interference. All checks passed:

| Command | Result |
| --- | --- |
| `pnpm test` | 483 passed; zero failures, cancellations, or skips |
| `pnpm typecheck` | Exit 0 |
| `pnpm build` | Exit 0 |
| `pnpm test:e2e` | 122 passed |
| `pnpm desktop:test` | 18 passed; zero failures, cancellations, or skips |
| `pnpm mobile:typecheck` | Exit 0 |
| `pnpm desktop:package` | Exit 0; Apple Silicon local pilot ZIP rebuilt |

The native suite includes real Swift execution and relocated packaged setup, lock, recovery, and financial data retention. No platform checks were skipped. Port-80 normalization is verified through the real request policy without privileged binding.

Full logs are `/tmp/access-final-{node,types,build,browser,desktop,mobile,package}.log`. The independent review gate is complete, with every Important finding verified by the final fix pass. The five Minors remain deferred. The author verified the fixes; the independent reviewer did not review the post-fix snapshot again, as required by the selected execution workflow.

The package is `dist/macos/Financial-Life-0.1.0-macos-arm64.zip`. The branch and native worktree remain in place. The original main checkout remains at `2198198`. This plan's scratch workspace can be removed after the fix commit and successful TokenSave sync.

## Remaining release limitations

The package is an unsigned Apple Silicon local pilot without distributor Google configuration. Finder handoff, live consent, and physical macOS 13.5 remain manual checks. Stored files rely on OS protection. The five Minors above remain deferred.

The earlier UI inspection reported existing Impeccable setup drift. Its notice was: "Impeccable found setup issues in your project. Run `/impeccable doctor` to see them. Fixing them lets Impeccable catch design problems as you build." No unrelated setup repair was made.
