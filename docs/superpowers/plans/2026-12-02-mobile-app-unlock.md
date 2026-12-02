# Mobile App Unlock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Protect the Android app with strong biometrics and the device credential fallback, while preserving offline access and pending work.

**Architecture:** Add one testable unlock controller and a thin Expo adapter. Place an unlock boundary around the existing financial screens without remounting them during later locks. Use Expo screen-capture protection and a small native configuration change for recent-app privacy.

**Tech Stack:** React Native 0.88.1, Expo 58, TypeScript, React Native Paper, SecureStore, Expo LocalAuthentication, Expo ScreenCapture, and the existing Node test runner.

**Spec:** [Accepted mobile app unlock design](../../mobile-app-unlock-design.md), [ADR 0015](../../adr/0015-mobile-app-unlock-with-device-credentials.md).

## Global Constraints

- Work on `codex/mobile-app-unlock`. TokenSave must track this branch. Run `tokensave sync` immediately after every successful commit.
- Initial target: the existing personal Android app on Pixel 8 Pro. Preview-only protection with capture allowed uses Android 13 or later; earlier versions require separate assessment.
- Strong biometrics and the existing device credential are sufficient. Do not create an app PIN or require Google sign-in.
- Enable unlock by default. Require verification on cold start and after at least 30 seconds in the background. Hide financial content immediately on backgrounding.
- Remain locked after failure or cancellation, and when no device credential exists. Direct the user to Android security settings when setup is required.
- Require successful verification before disabling unlock. Accept newly enrolled strong biometrics without a separate app enrollment procedure.
- Block capture while unlock is enabled. Allow capture when disabled, but always hide recent-app previews.
- Retain pending edits while the process remains alive. Do not add database encryption or change financial backup and sync formats.
- Store the unlock preference on this phone outside the synchronized dataset and financial backup configuration.
- Use short, clear English and the existing mobile theme and components.

## Review Focus

- Native credential authentication can background the React Native activity. One successful attempt must not trigger another prompt after 30 seconds.
- A setting read, write, or capture-protection error must not expose financial content or silently disable protection.
- File selection, sharing, and Google sign-in can finish while the app is covered. Retain their results until unlock succeeds.
- Existing native modals and the keyboard can appear above an ordinary React view. The lock must cover them and block accessibility access.
- Fast background changes and late authentication replies must not reveal content in the background or start concurrent prompts.

## Task 1: Unlock lifecycle and preference policy

**Files:** Create `apps/mobile/src/app-unlock.ts` and `tests/mobile-app-unlock.test.ts`.

**Interfaces:** Export `createAppUnlock(ports: UnlockPorts): AppUnlock`. The ports provide `readEnabled(): Promise<boolean>`, `writeEnabled(enabled: boolean): Promise<void>`, `authenticate(): Promise<UnlockResult>`, `setCaptureBlocked(blocked: boolean): Promise<void>`, and `now(): number`. `UnlockResult` distinguishes success from failure and carries `needsDeviceSecurity: boolean` on failure. `AppUnlock` exposes `snapshot()`, `subscribe(listener)`, `initialize()`, `setForeground(active: boolean)`, `setFocused(focused: boolean)`, `unlock()`, `setEnabled(enabled: boolean)`, and `dispose()`. Async actions return `Promise<void>`; subscription returns an unsubscribe function. The snapshot contains `ready`, `enabled`, `locked`, `covered`, `busy`, `needsDeviceSecurity`, and `error`.

- [x] Write failing controller tests using a controlled clock, deferred native authentication, and in-memory preference storage. Assert real controller state and policy side effects, without importing React Native.

```ts
// Harness operations below invoke the real controller through the interfaces above.
await unlockSuccessfully();
controller.setForeground(false);
assert.equal(controller.snapshot().covered, true);
clock = 29_999;
controller.setForeground(true);
assert.equal(controller.snapshot().locked, false);
controller.setForeground(false);
clock = 59_999;
controller.setForeground(true);
assert.equal(controller.snapshot().locked, true);
assert.equal(controller.snapshot().covered, true);
```

- [x] Add cases for cold start, saved opt-out, failed setting reads, cancellation, lockout, missing device security, thrown native errors, and explicit retry. No failing outcome may clear `covered` while enabled.
- [x] Add deferred cases: repeated Unlock taps call native authentication once; an authentication activity lasting 31 seconds does not cause a prompt loop; a reply after disposal has no effect; success while backgrounded does not reveal content.
- [x] Add setting-change cases: failed verification cannot save `false`; successful disable saves `false` and allows capture; successful enable blocks capture. Failed persistence or capture changes retain the prior effective policy and keep content covered if protection cannot be restored.
- [x] Add focus cases: Android blur hides content, focus alone does not clear a required lock, and duplicate background events cannot reset the original absence time.
- [x] Run `node --test tests/mobile-app-unlock.test.ts`. Confirm failure because production behavior is absent.
- [x] Implement the controller. Derive coverage from foreground/focus state and verification state. Measure elapsed background time with the supplied monotonic clock. Keep one authentication attempt active and reject stale callbacks. Separate the native authentication activity's transitions from unrelated external activities.
- [x] Run the controller tests, then `pnpm test`. Resolve feature failures and report any baseline failures separately.
- [x] Commit this deliverable, then run `tokensave sync` and confirm success before continuing.

## Task 2: Native verification and Android privacy

**Files:** Create `apps/mobile/src/app-unlock-native.ts`, `apps/mobile/plugins/with-app-privacy.cjs`, and `tests/android-app-privacy.test.ts`. Modify `apps/mobile/package.json`, `apps/mobile/app.json`, and `pnpm-lock.yaml`.

**Interfaces:** Export `nativeUnlockPorts: UnlockPorts` from the native adapter. Export the Expo configuration plugin from `with-app-privacy.cjs`; it configures `MainActivity.onCreate` through `withMainActivity`.

- [x] Write failing plugin tests that run the registered modification against generated-style Kotlin activities. Verify one guarded native preview-protection call after repeated application. Reject unsupported activity formats or missing insertion points instead of silently omitting privacy protection.
- [x] Run `node --test tests/android-app-privacy.test.ts`. Confirm failure before implementing the plugin.
- [x] Install Expo-compatible `expo-local-authentication` and `expo-screen-capture` in the mobile workspace. Resolve versions with Expo's SDK 58 compatibility metadata and update the lockfile. Do not upgrade unrelated packages.
- [x] Implement the adapter with `authenticateAsync({biometricsSecurityLevel: 'strong', disableDeviceFallback: false})`. Use device-security enrollment to distinguish missing device credentials; do not reject phones because biometric hardware or enrollment is absent. Convert errors to controller outcomes without logging credentials.
- [x] Store the preference under SecureStore key `financial-life.app-unlock.enabled` and service `app.financiallife.companion.unlock`. A missing value means enabled; accept only explicit `true` or `false` values. A read error or invalid value must not grant access. Use `performance.now()` for elapsed time.
- [x] Use Expo ScreenCapture's prevent/allow methods for the controller's capture port. Do not add biometric authentication to existing sync recovery keys or price-provider credentials.
- [x] Implement the plugin to add `setRecentsScreenshotEnabled(false)` to Kotlin `MainActivity.onCreate`, guarded by Android API 33. Register the plugin in `app.json`; generated Android files remain generated artifacts.
- [x] Run the plugin tests and `pnpm mobile:typecheck`. Run `pnpm --filter @financial-life/mobile exec expo prebuild --platform android --no-install` twice, then compile `:app:compileReleaseKotlin` in `apps/mobile/android`. The plugin must remain idempotent and Kotlin must compile.
- [x] Commit this deliverable, then run `tokensave sync` and confirm success.

## Task 3: Unlock boundary, settings, and end-to-end checks

**Files:** Create `apps/mobile/src/AppUnlock.tsx`. Modify `apps/mobile/App.tsx`, `apps/mobile/src/screens/Transfer.tsx`, and `docs/mobile-app-unlock-design.md`.

**Interfaces:** Export `AppUnlock({children}: {children: ReactNode})` and `useAppUnlock()` from `AppUnlock.tsx`. The hook exposes `enabled`, `busy`, `error`, and `setEnabled(enabled: boolean): Promise<void>` to the device-local settings control. The boundary uses Task 1's controller with Task 2's native ports.

- [x] Subscribe to controller snapshots and React Native AppState/focus changes. Initialize once; remove listeners and discard late callbacks on cleanup. Prompt once when verification becomes required; after cancellation or failure, wait for an explicit Unlock action.
- [x] Wrap `Companion` inside `AppUnlock`, under the existing theme and safe-area providers. Do not mount financial screens before initial access succeeds. After the first successful access, retain them during later locks and background intervals.
- [x] Cover hidden content with an opaque native modal above existing dialogs. Block underlying touch and accessibility access, dismiss the keyboard, and show no financial values in lock messages. Confirm the lock remains above existing search dialogs.
- [x] Provide clear Unlock and Retry actions, plus Android security settings when the phone has no credential. Never offer an unauthenticated disable action from the locked screen.
- [x] Add an App unlock section to the existing JSON transfer/device-tools screen using React Native Paper controls. Disabling requires fresh verification. Keep the preference independent of restore and sync data. Show failures without reporting an unsuccessful change as saved.
- [x] Run `node --test tests/mobile-app-unlock.test.ts tests/android-app-privacy.test.ts`, `pnpm test`, `pnpm typecheck`, `pnpm mobile:typecheck`, and `pnpm mobile:bundle`. All feature checks must pass. If the sandbox blocks local test listeners, rerun with the required permission; do not alter tests to avoid the restriction.
- [x] Build with `pnpm mobile:apk`. Verify on an available target device or emulator: cold start; biometric and credential-only unlock; cancel, lockout, and retry; absent screen lock; 29-second and 30-second returns; an authentication prompt lasting 31 seconds; process restart; setting changes; screenshot/recording policy; recent-app privacy; Google sign-in; file picker/share returns; retained edits; open native modals; and accessibility behind the cover.
- [x] Record which device checks actually ran. If a target is unavailable, state that device verification remains outstanding; do not claim that authentication or native privacy was tested through Node tests.
- [x] Review the complete branch against the accepted design. Update the design document's implementation status and verification evidence. Commit the final deliverable, run `tokensave sync`, and confirm success before reporting completion. Do not push or publish unless requested.

## Execution

Plan status: approved and implemented inline in this session. The three deliverables were implemented on `codex/mobile-app-unlock`. One fresh-context review and native regression checks found issues that were fixed with failing tests first. See the [design verification evidence](../../mobile-app-unlock-design.md#implementation-and-verification-evidence) for completed checks and remaining physical-device checks. No push or publication was requested or performed.


Implementation notes: shared unlock context and the existing search component also changed. Search dialogs hide their native window while covered and retain their React state. Native window callbacks aggregate focus and capture policy. Focus-only covering coalesces 50 ms window handoffs; background covering remains immediate. Enabling also verifies device security.
