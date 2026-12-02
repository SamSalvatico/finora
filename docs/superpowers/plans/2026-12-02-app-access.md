# Local App Access Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enforce desktop app access in the local API while preserving offline use and the existing financial workflows.

**Architecture:** A device-local access service owns the PIN verifier, verification limits, setup capabilities, and in-memory browser sessions. An autoloaded Fastify plugin guards application routes; the existing browser unlock controller becomes its client. The launcher and a local command authorize setup and recovery through private local files.

**Tech Stack:** Existing Node >=26.13.0, TypeScript, Fastify 5, React, Swift launcher, Node test runner, and Playwright. Add only `@fastify/cookie@11.1.5` for cookie parsing and serialization; use Node crypto and filesystem APIs for local state.

**Spec:** [Approved app access design](../specs/2026-12-02-app-access-design.md), [ADR 0017](../../adr/0017-local-dataset-ownership-and-api-access.md).

## Global Constraints

- Keep the API bound to `127.0.0.1`; Google sign-in remains optional for Drive synchronization.
- Use one mandatory six-digit PIN per local installation. Use Node's asynchronous `crypto.scrypt` with a random salt and constant-time verifier comparison.
- After five failed attempts, reject further verification attempts for 30 seconds. Persist the attempt state across API restart.
- Lock after all session tabs are hidden for 30 seconds, after five minutes without user activity, and after 12 hours regardless of activity. Polls do not extend idle expiry.
- API restart invalidates every session. Valid sessions can survive page reload. PIN change and recovery revoke every session.
- Use an `HttpOnly`, host-only cookie with `SameSite=Strict` and `Path=/api`; require `Secure` if transport becomes HTTPS.
- Setup capabilities expire after five minutes, are single-use, and are bound to installation, running process, and purpose.
- Use `@fastify/autoload` for plugins and routes. Give each new application route a dedicated folder under `apps/api/src/routes`.
- Access state stays outside synchronized financial data and financial backups. Retain mobile OS unlock behavior.
- Follow the repository's simple-English rules. Preserve drafts and never automatically replay interrupted writes.
- Start execution in an isolated worktree using the using-git-worktrees skill. Check and register its TokenSave branch. After every successful commit, run `tokensave sync` in that checkout and confirm success before continuing.

## Review Focus

- Concurrent unlock, PIN change, and recovery: a verification started against an old credential must not issue a session afterward. Task 1 tests this race.
- A closed or suspended visible tab: stale visibility must not prevent server expiry. Task 2 tests missing presence reports.
- A future route or an alternate download URL: it must inherit authentication and fresh-PIN checks where applicable. Tasks 3 and 5 test these paths.
- PIN confirmation or locking while a restore is pending: accepted work must finish once, with later requests blocked. Tasks 5 and 6 test admission and late responses.
- Setup from a packaged launcher or Vite proxy: origin changes, dynamic ports, spaces in paths, and logs must not break setup or expose its capability. Tasks 4 and 7 test these conditions.

## File responsibilities and shared contracts

- `apps/api/src/access.ts`: credential persistence, PIN verification, attempt budget, and setup/recovery completion.
- `apps/api/src/access-sessions.ts`: session records, revocation, presence, and deadlines.
- `apps/api/src/access-control.ts`: private runtime record and capability mailbox shared by the server and local command.
- `apps/api/src/access-cli.ts`: issue a local setup/recovery URL; never mutate an active credential directly.
- `apps/api/src/plugins/app-access.ts`: cookie support and deny-by-default API enforcement before dataset hooks.
- `apps/api/src/routes/access-{status,setup,unlock,lock,presence,pin}/index.ts`: one dedicated folder per access route.
- Existing `app-unlock.ts`, `AppUnlock.tsx`, and `api.ts`: server-backed unlock, browser events, and request guards.
- `apps/web/src/FreshPin.tsx`: an inline PIN confirmation dialog used by existing backup and sync actions.

Export these types from `access-sessions.ts`: `Presence = {tabId:string; visible:boolean; activity:boolean}`, `Session = {id:string; csrf:string}`, and `SessionStatus = {unlocked:boolean; csrf?:string; expiresAt?:number; idleExpiresAt?:number; hiddenExpiresAt?:number}`. Expiry values are server epoch milliseconds. Session IDs and CSRF values come from separate 32-byte random values. Do not return the session cookie value in JSON.

The access service exports `AppAccess = ReturnType<typeof createAppAccess>`. `buildApp` requires `access:AppAccess`; there is no production authentication-disable option. Pass the same service through plugin and route options. Keep financial database ownership independent of access state.

## Task 1: Persist and verify the installation credential

**Files:** Create `apps/api/src/access.ts`, `tests/app-access-credential.test.ts`.

**Interfaces:** Produce `createAppAccess({statePath:string, now?:()=>number})`, initially exposing `configured():boolean`, `recoveryRequired():boolean`, `retryAt():number`, `verifyPin(pin:string):Promise<void>`, and `replaceCredential(pin:string,confirmation:string):Promise<void>`. Credential replacement is a trusted in-process primitive, never an HTTP endpoint; Task 4 can call it only after local capability validation. Tests can initialize their private temporary state through it. Extend this same service in later tasks rather than creating another authentication service.

- [ ] **1. Write failing Node tests** named `validates six digits and confirmation`, `stores a salted verifier outside the database`, `persists a shared attempt budget`, `rejects invalid credential state`, and `parallel failures cannot evade the attempt budget`. Assert invalid format or mismatched confirmation cannot create state; five failures set `retryAt = now + 30_000`; a correct PIN is rejected during that wait; reopening the service retains the wait; malformed state fails closed. Parallel failures must share the same budget.

  ```ts
  assert.equal(access.retryAt(), now + 30_000);
  assert.equal(reopened.retryAt(), access.retryAt());
  assert.equal(savedState.includes('123456'), false);
  ```
- [ ] **2. Run** `node --test tests/app-access-credential.test.ts`. Confirm failure for missing behavior, rather than a test syntax error.
- [ ] **3. Implement** the credential state in `access.ts`. Use versioned JSON, a 16-byte random salt, a 32-byte derived key, and async scrypt with `N=131072`, `r=8`, `p=1`, `maxmem=256*1024*1024`. Serialize verification and credential mutation; recheck credential revision after each await. Use atomic replace, directory mode `0700`, file mode `0600`, and bounded validated KDF parameters on load. Storage failures deny access. Corrupt state sets `recoveryRequired()` without preventing the minimal server/recovery interface from starting. Keep the PIN out of errors and logs.
- [ ] **4. Run** the focused test command and `pnpm typecheck`; expect zero failures and exit code 0.
- [ ] **5. Commit** the credential module and tests with `feat: add device-local PIN verification`. Run `tokensave sync` and confirm success.

## Task 2: Add revocable sessions and server deadlines

**Files:** Create `apps/api/src/access-sessions.ts`, `tests/app-access-sessions.test.ts`; modify `apps/api/src/access.ts`.

**Interfaces:** Produce `createSessions({now?:()=>number})` with `issue():{token:string;session:Session}`, `require(token:string|undefined):Session`, `status(token:string|undefined):SessionStatus`, `presence(token:string,input:Presence):SessionStatus`, `revoke(token:string):void`, and `revokeAll():void`. Extend `AppAccess` with `unlock(pin:string):Promise<{token:string;session:Session}>`, these session methods, `verifySensitive(token:string,pin:string|undefined):Promise<void>`, and `changePin(token:string,current:string,next:string,confirmation:string):Promise<void>`.

- [ ] **1. Write failing controlled-time tests** named `expires all-hidden session at 30000 ms`, `polling never extends 300000 ms idle deadline`, `expires active session at 43200000 ms`, `missed visible reports cannot keep a session alive`, and `PIN change revokes all profiles`. Assert two issued sessions are independent; revoking one preserves the other; changing the PIN revokes both; an old token fails after service restart. Assert activity reports cannot revive an expired session.

  ```ts
  assert.equal(sessions.status(token).unlocked, false); // after each exact deadline
  assert.equal(sessions.status(otherToken).unlocked, true); // after revoking only token
  ```
- [ ] **2. Run** `node --test tests/app-access-sessions.test.ts`; confirm the new cases fail.
- [ ] **3. Implement** the session contract. Every protected request validates deadlines without extending activity. Presence reports arrive every five seconds only while visible; real input is reported separately from heartbeat/polling. Use per-tab expiring visibility proof: without fresh visible proof, access expires no later than 30 seconds after the last visible report; an explicit transition to all-hidden starts the 30-second grace. Repeated hidden reports cannot extend that deadline. Expired tokens stay invalid. PIN change uses the same persistent verification budget and revokes sessions only after successful credential replacement.
- [ ] **4. Run** `node --test tests/app-access-credential.test.ts tests/app-access-sessions.test.ts`; expect all tests to pass. Add a credential-race test: pause verification, request a credential change/recovery, resume both, and assert no session based on the old credential survives. Session issuance must be in the same serialized operation as PIN verification.
- [ ] **5. Commit** with `feat: add local access sessions and expiry`. Run `tokensave sync` and confirm success.

## Task 3: Enforce access across the Fastify API

**Files:** Create `apps/api/src/plugins/app-access.ts`, the access route folders listed above except `access-setup` (Task 4), `tests/app-access-api.test.ts`, and `tests/helpers/authenticated-api.ts`. Modify `apps/api/package.json`, `pnpm-lock.yaml`, `apps/api/src/app.ts`, `apps/api/src/index.ts`, `apps/api/src/routes.ts`, `apps/api/src/plugins/request-policy.ts`, `apps/api/src/plugins/dataset-boundary.ts`, and `apps/api/src/routes/health/index.ts`.

**Interfaces:** Consume `AppAccess`. Expose the HTTP contract below, with the capability-based setup route completed in Task 4. The helper produces `createAuthenticatedApi(options:Omit<Parameters<typeof buildApp>[0],'access'>):Promise<{app:FastifyInstance; inject:FastifyInstance['inject']; access:AppAccess}>`; it creates temporary access state, calls `replaceCredential` and `unlock` through the real service, and adds the resulting cookie and CSRF header to its `inject` wrapper. It must not call `app.ready()` before callers can register test-only routes. Clean up its temporary directory on app close. Security tests use raw `buildApp` and raw `app.inject`.

| Route | Request / response | Access |
| --- | --- | --- |
| `GET /api/access/status` | Minimal `configured`, `recoveryRequired`, `retryAt`, and `SessionStatus` | Public; CSRF only for an already valid cookie |
| `POST /api/access/setup` | `{capability,purpose,pin,confirmation}`; completes Task 4 then issues a session | Local capability and same-origin JSON |
| `POST /api/access/unlock` | `{pin}`; sets cookie and returns session status | Same-origin JSON and shared attempt limits |
| `POST /api/access/lock` | `{}`; revoke current session and clear cookie | Session and CSRF |
| `POST /api/access/presence` | `Presence`; return current status | Session and CSRF |
| `POST /api/access/pin` | `{currentPin,nextPin,confirmation}`; revoke all sessions | Session, CSRF, and current PIN |

- [ ] **1. Write failing API tests** named `protects reads writes downloads and sync by default`, `new child routes inherit protection`, `rejects foreign Host and Origin`, `requires CSRF for state changes`, and `access endpoints bypass financial dataset guards`. Register a probe child route after `buildApp` to prove the default without adding a production test route. Assert raw protected calls return `401` with code `app_locked`, valid cookies reach handlers, foreign origins/CSRF failures return `403`, cooldown returns `429` and `Retry-After`, and public health returns only `{status:'ok'}` without dataset-generation headers. Unknown routes must not expose data. Reject oversized or extra access-body fields through schemas.

  ```ts
  assert.equal(unauthenticated.statusCode, 401);
  assert.equal(unauthenticated.json().code, 'app_locked');
  assert.equal(foreignOrigin.statusCode, 403);
  ```
- [ ] **2. Run** `node --test tests/app-access-api.test.ts`; confirm the cases fail before enforcement.
- [ ] **3. Add and lock** the dependency with `pnpm --filter @financial-life/api add --save-exact @fastify/cookie@11.1.5`. Register it before the auth hook. Run authentication in `onRequest`, before body parsing and the dataset hooks. Permit only exact public method/route pairs; do not exempt a URL prefix. Add `Cache-Control: no-store` to API financial/access responses and redact Cookie, Set-Cookie, `x-app-pin`, PIN, and capability fields from logging.
- [ ] **4. Implement** the available route table and hook ordering through autoload options. Require `x-app-csrf` to match the session for protected mutations. Require a permitted Origin for public setup/unlock; preserve the explicit Vite origins. Check Host even for reads. Exclude all access endpoints and health from dataset generation/conflict/write-admission hooks. Do not let a locked replica prevent locking, unlocking, PIN change, or recovery. Wire the required access service from `index.ts` using the resolved database path plus `.access/state.json`. After listen, update allowed Hosts with the actual port so existing `PORT=0` runtime tests still work. A PIN check awaited by a sensitive handler must revalidate session and credential revision before admission.
- [ ] **5. Migrate existing API test setup** to `createAuthenticatedApi`, using its `inject` instead of unauthenticated `app.inject`, in `tests/{api,backups,bonds,cash-adjustments,eodhd-fetch,eodhd-metadata,import-api,instrument-broker,instrument-classification,macos-package,persistence,planning-api,planning-integration,realized,reports,returns,reviews,server-env,sync-api,transaction-prices}.test.ts`. Keep each test's database and business assertions. Use explicit real access services for tests of restart; do not replace their raw authentication assertions with a preauthenticated client.
- [ ] **6. Run** `node --test tests/app-access-*.test.ts`, then `pnpm test` and `pnpm typecheck`. Expect no unauthenticated business fixtures, no financial regression failures, and no authentication-disable option.
- [ ] **7. Commit** with `feat: require app sessions across the local API`. Run `tokensave sync` and confirm success.

## Task 4: Authorize setup and recovery through local owner actions

**Files:** Create `apps/api/src/access-control.ts`, `apps/api/src/access-cli.ts`, `apps/api/src/routes/access-setup/index.ts`, `tests/app-access-control.test.ts`. Modify `apps/api/src/access.ts`, `apps/api/src/index.ts`, `apps/api/src/paths.ts`, `apps/desktop/main.swift`, `apps/desktop/ServerProcess.swift`, `tests/desktop-runtime.test.ts`, `tests/macos-launcher.test.ts`, and `tests/macos/ServerProcessTests.swift`.

**Interfaces:** Produce `accessDirectory(databasePath:string):string`, locating access state in `databasePath + '.access'`; `issueLocalAccessCapability({databasePath:string,purpose:'setup'|'recover',uiOrigin?:string}):Promise<string>`, returning a URL; and `AppAccess.completeSetup(capability:string,purpose:'setup'|'recover',pin:string,confirmation:string):Promise<{token:string;session:Session}>`. Extend the service with `startLocalControl(origin:string,allowedUiOrigins:string[]):void` and `close():void`. The local command is `node apps/api/src/access-cli.ts setup|recover --database <absolute-path>` with optional `--ui-origin <configured-ui-origin>`; it acts on an already running installation. Missing/stale runtime information must return a clear error without changing financial data.

- [ ] **1. Write failing tests** named `browser cannot issue a setup capability`, `capability is purpose process and expiry bound`, `only one concurrent setup consumes a capability`, `recovery preserves data and revokes all sessions`, and `launcher never logs capability URLs`. Assert expiry at exactly `300_000` ms; reject replay and capability from a previous server instance. Test spaces in paths and file modes. Confirm an ordinary reopen cannot reset a configured PIN.

  ```ts
  assert.equal(replayedSetup.statusCode, 403);
  assert.equal(expiredSetup.statusCode, 403);
  assert.equal(serverLog.includes(capability), false);
  ```
- [ ] **2. Run** `node --test tests/app-access-control.test.ts tests/desktop-runtime.test.ts tests/macos-launcher.test.ts`; confirm new assertions fail.
- [ ] **3. Implement** a private runtime record containing actual origin, the configured UI-origin allowlist, and a fresh instance nonce, plus an atomic single-capability mailbox containing token hash, purpose, instance nonce, and expiry. The local command creates the mailbox; browser routes can only consume it. Reject `uiOrigin` outside that allowlist. Reject setup against configured or corrupt state; only explicit recovery can replace it. Use private directory/file modes. Server access checks observe an explicit recovery command and revoke existing sessions before allowing further protected work. All credential replacement remains inside the running server's serialized service. Remove runtime state on orderly close; a new nonce rejects stale state after a crash.
- [ ] **4. Wire** the resolved database path and access service in `index.ts`. Publish runtime origin after listen. Update allowed Hosts to use the actual port when `PORT=0`; never trust the requested zero port or a browser-supplied origin. Keep the existing readiness line free of capabilities.
- [ ] **5. Add launcher actions** for first setup and explicit “Reset app PIN…” recovery with local confirmation. Invoke the local command using the bundled Node binary, capture its URL in a separate private pipe, and open it without sending it to `server.log`. Keep ordinary Open Financial Life unchanged after setup. Never enable recovery through an unauthenticated HTTP request or distributed open notification.
- [ ] **6. Run** the focused commands and `pnpm desktop:test`. On supported macOS, compile and exercise the real Swift launcher tests; report platform skips elsewhere. Expect data retention, proper shutdown, dynamic-port support, and no capabilities in normal server output/logs.
- [ ] **7. Commit** with `feat: add trusted local PIN setup and recovery`. Run `tokensave sync` and confirm success.

## Task 5: Enforce fresh PIN checks on sensitive effects

**Files:** Modify `apps/api/src/routes/backups-download/index.ts`, `apps/api/src/routes/backups-restore/index.ts`, `apps/api/src/sync/routes.ts`, `packages/sync/src/coordinator.ts`, `tests/backups.test.ts`, `tests/sync-api.test.ts`, and `tests/sync-coordinator.test.ts`; create `tests/app-access-sensitive.test.ts`.

**Interfaces:** Sensitive action requests supply `x-app-pin` to `AppAccess.verifySensitive(sessionToken,pin)`. PIN change uses its existing current-PIN body field and the same verifier. Extend the coordinator method to `startSync(beforeCreate?:()=>Promise<void>)`, retaining its inferred return shape; existing mobile callers can omit the callback. Do not annotate it with `SyncStart`: that presentation alias already derives from this method and would create a circular type. The desktop API supplies a callback that checks fresh PIN before enrollment creates or returns a recovery secret. Keep this callback inside the serialized sync operation immediately before enrollment preparation.

- [ ] **1. Write failing tests** named `backup exports and restore require another PIN`, `recovery copy download requires another PIN`, `sync replacement cannot bypass fresh verification`, `normal sync requires no second PIN`, and `initial sync verifies before creating its recovery secret`. Assert missing PIN returns `409` with code `pin_required`; wrong PIN uses the shared attempt budget; no key is created or dataset replaced before the check. Cover join confirmation and replacement publication as dataset-replacement effects. A public status response must never include a recovery secret.

  ```ts
  assert.equal(missingPin.statusCode, 409);
  assert.equal(missingPin.json().code, 'pin_required');
  assert.equal(createdKeys.length, 0); // rejected enrollment
  ```
- [ ] **2. Run** `node --test tests/app-access-sensitive.test.ts tests/sync-coordinator.test.ts`; confirm missing enforcement fails.
- [ ] **3. Implement** the checks before invoking the existing backup/restore/sync action. Gate retained recovery exports in `syncRead`, despite their GET method. Pass `DomainError` authentication challenges through the sync route wrapper instead of converting them to `sync_failed`. Do not require fresh PIN for every ordinary Sync now call or add desktop authentication dependencies to mobile. Update existing backup/sync business tests to send `x-app-pin` for sensitive actions explicitly; never make the general authenticated fixture supply it automatically.
- [ ] **4. Add an admission test** with a deferred restore/sync operation: after all checks pass, lock its session; resolve the operation and assert it finishes once, while a second protected request returns `401`. Also expire/revoke during slow PIN verification and assert work has not been admitted.
- [ ] **5. Run** `node --test tests/app-access-sensitive.test.ts tests/backups.test.ts tests/sync-api.test.ts tests/sync-coordinator.test.ts`, plus `pnpm mobile:typecheck`. Expect all tests to pass; backups and sync must preserve/exclude access state as specified.
- [ ] **6. Commit** with `feat: verify PIN before sensitive financial actions`. Run `tokensave sync` and confirm success.

## Task 6: Connect browser unlock and sensitive-action UI

**Files:** Modify `apps/web/src/app-unlock.ts`, `apps/web/src/AppUnlock.tsx`, `apps/web/src/api.ts`, `apps/web/src/Settings.tsx`, `apps/web/src/Sync.tsx`, `apps/web/src/App.tsx`, `tests/desktop-app-unlock.test.ts`; create `apps/web/src/FreshPin.tsx` and `tests/app-access-browser-client.test.ts`.

**Interfaces:** Retain controller `snapshot`, `subscribe`, `initialize`, `requestEpoch`, `waitForAccess`, `setVisible`, `unlock`, `setup`, `changePin`, and `lockAll`. Replace local storage/crypto ports with `fetch:typeof fetch`, `visible():boolean`, `now?:()=>number`, and a tab ID. Make initialization asynchronous and expose `csrf():string|undefined`, `noteActivity():void`, and `invalidate():void`. Export `FreshPin({open:boolean,busy:boolean,error:string,onConfirm:(pin:string)=>void,onCancel:()=>void})` for explicit action confirmation.

- [ ] **1. Replace obsolete browser-verifier tests** with transport-backed controller tests named `server status controls first mount and reload`, `old browser PIN storage cannot grant access`, `401 locks before request waiters resume`, `late financial responses stay hidden`, and `confirmation never replays an unknown write`. Assert lock/status errors do not deadlock behind `waitForAccess`; blocked reads resume only after valid server status, while writes never queue for replay.

  ```ts
  assert.equal(controller.requestEpoch(), null); // after API rejection
  assert.equal(writeAttempts, 1); // unknown outcome followed by unlock
  ```
- [ ] **2. Run** `node --test tests/desktop-app-unlock.test.ts tests/app-access-browser-client.test.ts`; confirm the old browser-only controller fails these cases.
- [ ] **3. Implement** direct access-endpoint requests outside the guarded financial `request` helper to avoid an import/wait cycle. Consume and remove the setup URL fragment immediately; retain its capability only in memory until setup succeeds or expires. Read server status before financial UI mount. Ignore old local PIN data as authority. Preserve the existing epoch checks and covered/inert draft container.
- [ ] **4. Wire browser events** for visibility, pagehide/pageshow, real keyboard/pointer input, and five-second visible presence. Broadcast only lock/unlock notifications, never credentials or tokens. A receiving tab confirms server status before revealing data. Send a best-effort hidden report on pagehide, with server expiry as fallback. Process financial `401/app_locked` before waiting for access and call `invalidate()`; attach CSRF to protected mutations and never treat polling as activity.
- [ ] **5. Add `FreshPin`** to backup export, restore, recovery-copy export, and conditional sync-secret/replacement actions. Put each submitted PIN in `x-app-pin` only for that action request. Clear it on submit, cancel, hide, or lock. For `pin_required` before sync enrollment, ask for explicit confirmation and submit a new action; never retry a network-unknown or partially accepted write automatically. Retain current destructive-action review steps and operation IDs.
- [ ] **6. Update copy** from “this browser profile” to “this device” and describe shared tabs, idle expiry, and local recovery. Remove instructions that clearing browser storage resets access. Keep the current UI structure and accessible labels, focus handling, and error states.
- [ ] **7. Run** the focused tests, `pnpm typecheck`, and `pnpm build`; expect all to pass.
- [ ] **8. Commit** with `feat: connect desktop unlock to API sessions`. Run `tokensave sync` and confirm success.

## Task 7: Verify packaged, development, and financial workflows

**Files:** Create `tests/browser/fixtures.ts`, `tests/browser/access-global-setup.ts`; modify `playwright.config.ts`, `tests/browser/helpers.ts`, `tests/browser/app-unlock.spec.ts`, `tests/browser/backups.spec.ts`, `tests/browser/sync.spec.ts`, `apps/web/vite.config.ts`, `scripts/dev.mjs`, `docs/desktop-app-unlock.md`, `docs/macos-distribution.md`, and `README.md`. Migrate test imports to the shared fixture in `tests/browser/{bonds,cash-adjustments,design-system,desktop-refinements,editors,entry,eodhd,import,metadata,paste,pending,planning,realized,reports,returns,reviews,signal,table-filters}.spec.ts`.

**Interfaces:** `fixtures.ts` exports Playwright `test` and `expect`; its isolated API request fixture obtains a real session and CSRF for test seeding without unlocking the page's browser context. `helpers.ts` keeps `openApp`, `reloadApp`, and `unlockApp`; reload accepts a valid existing session. Global setup waits for health, runs the local setup command against the temporary test database, and completes setup with a known test PIN through the real endpoint. No test-only server bypass or public setup-token endpoint is allowed.

- [ ] **1. Write failing end-to-end cases** for direct unauthenticated API rejection, shared-tab unlock/lock, separate browser profiles, reload reuse, local recovery, storage clearing, and PIN-confirmed backup actions. Count financial requests separately from access status/presence traffic. Use controlled server clocks in Node tests for exact deadlines; changing only `page.clock` cannot prove API expiry.

  ```ts
  expect((await rawRequest.get('/api/accounts')).status()).toBe(401);
  await expect(otherTab.getByRole('heading', {name:'Transactions', exact:true})).toBeVisible();
  ```
- [ ] **2. Run** `pnpm test:e2e -- tests/browser/app-unlock.spec.ts tests/browser/backups.spec.ts tests/browser/sync.spec.ts`; confirm new assertions fail before fixture migration/integration.
- [ ] **3. Implement** the isolated seeding fixture and setup flow. Keep raw request contexts in explicit authentication-boundary tests. Replace direct unauthenticated seeding throughout browser tests, including `context.request` in `bonds.spec.ts`, without silently unlocking its browser context. Tests that change the PIN must restore the known PIN through the real local recovery path in teardown. Do not rely on test order. Preserve existing per-suite financial database behavior.
- [ ] **4. Verify Vite proxy behavior** with real cookies, permitted development Origin, and CSRF. Ensure first-setup command URLs can target the permitted Vite UI while retaining the API instance binding; never accept arbitrary browser-provided redirect origins. Update `scripts/dev.mjs` to print local setup/recovery instructions without putting a capability in server output. Keep ordinary production startup instructions usable without the launcher.
- [ ] **5. Update user documentation** for fresh local setup after upgrade, one PIN per installation, shared tabs, lock deadlines, sensitive actions, local recovery, and OS file protection. Remove the old browser-storage reset procedure. Keep ADR 0016 as historical context linked to its replacement.
- [ ] **6. Run final checks:** `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm test:e2e`, `pnpm desktop:test`, and `pnpm mobile:typecheck`. Run `pnpm desktop:package` on supported macOS and smoke-test setup, lock, recovery, and financial data retention with a temporary dataset. Report native/platform skips explicitly.
- [ ] **7. Review the complete branch** under the selected execution workflow, fix substantive findings, and rerun checks affected by those fixes. Confirm documentation matches the shipped behavior and no authentication bypass, credential export, or secret logging was introduced.
- [ ] **8. Commit** with `test: verify desktop app access and recovery workflows`. Run `tokensave sync` and confirm success before integration.

## Planning verification

Coverage: credential and races (Task 1); session policy (Task 2); all-route boundary and legacy API tests (Task 3); bootstrap, recovery, migration, and launcher (Task 4); sensitive effects and admitted work (Task 5); browser privacy/drafts and explicit confirmation (Task 6); packaged/development workflows, mobile compatibility, and documentation (Task 7).

References: [Fastify hook order](https://fastify.dev/docs/latest/Reference/Hooks/) and [official cookie plugin compatibility](https://github.com/fastify/fastify-cookie#compatibility). These inform hook placement and the one added dependency; they do not add hosted identity or distributed-session requirements.

This plan is awaiting review and execution-method selection. No product implementation is included in the planning change.
