import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAppUnlock, type UnlockPorts, type UnlockResult } from '../apps/mobile/src/app-unlock.ts';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}
function harness(saved = true) {
  let clock = 0, calls = 0, readFails = false, writesFail = 0, partialWrite = false;
  const writes: boolean[] = [], captures: boolean[] = [];
  let captureFailures: boolean[] = [];
  let verify: () => Promise<UnlockResult> = async () => ({ success: true });
  const ports: UnlockPorts = {
    readEnabled: async () => { if (readFails) throw Error('storage'); return saved; },
    writeEnabled: async value => { writes.push(value); if (writesFail-- > 0) { if (partialWrite) { saved = value; partialWrite = false; } throw Error('storage'); } saved = value; },
    authenticate: () => { calls++; return verify(); },
    setCaptureBlocked: async value => { captures.push(value); if (captureFailures.shift()) throw Error('capture'); },
    now: () => clock,
  };
  const controller = createAppUnlock(ports);
  return {
    controller, writes, captures,
    get calls() { return calls; },
    get saved() { return saved; },
    time: (value: number) => { clock = value; },
    readFailure: (value: boolean) => { readFails = value; },
    writeFailures: (value: number) => { writesFail = value; },
    partialWrite: () => { partialWrite = true; },
    captureFailures: (...values: boolean[]) => { captureFailures = values; },
    verify: (action: () => Promise<UnlockResult>) => { verify = action; },
    async open() { await controller.initialize(); await controller.unlock(); },
  };
}

test('cold start stays covered until native verification succeeds', async () => {
  const h = harness(), c = h.controller;
  assert.equal(c.snapshot().covered, true);
  await c.initialize();
  assert.equal(c.snapshot().ready, true);
  assert.equal(c.snapshot().locked, true);
  assert.deepEqual(h.captures, [true]);
  await c.unlock();
  assert.equal(c.snapshot().covered, false);
});

test('saved opt-out opens offline without native authentication', async () => {
  const h = harness(false);
  await h.controller.initialize();
  assert.equal(h.controller.snapshot().covered, false);
  assert.deepEqual(h.captures, [false]);
  assert.equal(h.calls, 0);
});

test('setting read failure cannot grant access; initialization can be retried', async () => {
  const h = harness(false), c = h.controller;
  h.readFailure(true);
  await c.initialize();
  await c.unlock();
  assert.equal(c.snapshot().covered, true);
  assert.equal(c.snapshot().ready, false);
  assert.ok(c.snapshot().error);
  h.readFailure(false);
  await c.initialize();
  assert.equal(c.snapshot().covered, false);
});

test('capture failure on startup keeps records hidden', async () => {
  const h = harness(false), c = h.controller;
  h.captureFailures(true);
  await c.initialize();
  assert.equal(c.snapshot().covered, true);
  assert.equal(c.snapshot().ready, false);
  await c.initialize();
  assert.equal(c.snapshot().covered, false);
});

test('background covers immediately; 29,999 ms returns freely and 30,000 ms locks', async () => {
  const h = harness(), c = h.controller;
  await h.open();
  c.setForeground(false);
  assert.equal(c.snapshot().covered, true);
  h.time(29_999); c.setForeground(true);
  assert.equal(c.snapshot().covered, false);
  c.setForeground(false);
  h.time(59_999); c.setForeground(true);
  assert.equal(c.snapshot().locked, true);
  assert.equal(c.snapshot().covered, true);
});

test('duplicate background events do not reset the absence time', async () => {
  const h = harness(), c = h.controller;
  await h.open(); c.setForeground(false);
  h.time(20_000); c.setForeground(false);
  h.time(30_000); c.setForeground(true);
  assert.equal(c.snapshot().locked, true);
});

test('Android blur covers content; focus cannot clear a required lock', async () => {
  const h = harness(), c = h.controller;
  await h.open(); c.setFocused(false);
  assert.equal(c.snapshot().covered, true);
  c.setFocused(true);
  assert.equal(c.snapshot().covered, false);
  c.setForeground(false); h.time(30_000); c.setForeground(true);
  c.setFocused(false); c.setFocused(true);
  assert.equal(c.snapshot().covered, true);
});

for (const reason of ['cancel', 'lockout', 'no credential', 'exception']) {
  test(`${reason} never clears the cover and allows explicit retry`, async () => {
    const h = harness(), c = h.controller;
    h.verify(async () => {
      if (reason === 'exception') throw Error('native');
      return { success: false, needsDeviceSecurity: reason === 'no credential' };
    });
    await c.initialize(); await c.unlock();
    assert.equal(c.snapshot().covered, true);
    assert.equal(c.snapshot().busy, false);
    assert.equal(c.snapshot().needsDeviceSecurity, reason === 'no credential');
    assert.ok(c.snapshot().error);
    h.verify(async () => ({ success: true }));
    await c.unlock();
    assert.equal(c.snapshot().covered, false);
  });
}

test('repeated Unlock actions cannot start concurrent prompts', async () => {
  const h = harness(), pending = deferred<UnlockResult>(), c = h.controller;
  h.verify(() => pending.promise); await c.initialize();
  const first = c.unlock(); await c.unlock(); await c.setEnabled(false);
  assert.equal(h.calls, 1);
  assert.equal(c.snapshot().covered, true);
  pending.resolve({ success: true }); await first;
  assert.equal(c.snapshot().covered, false);
});

for (const returnFirst of [true, false]) {
  test(`31-second native authentication does not re-lock (return first: ${returnFirst})`, async () => {
    const h = harness(), pending = deferred<UnlockResult>(), c = h.controller;
    h.verify(() => pending.promise); await c.initialize();
    const action = c.unlock(); c.setForeground(false); c.setFocused(false); h.time(31_000);
    if (returnFirst) { c.setForeground(true); c.setFocused(true); }
    pending.resolve({ success: true }); await action;
    if (!returnFirst) {
      assert.equal(c.snapshot().covered, true);
      c.setForeground(true); c.setFocused(true);
    }
    assert.equal(c.snapshot().covered, false);
    assert.equal(h.calls, 1);
    c.setForeground(false); h.time(61_000); c.setForeground(true);
    assert.equal(c.snapshot().covered, true);
  });
}

test('late native replies after disposal cannot publish or change policy', async () => {
  const h = harness(), pending = deferred<UnlockResult>(), c = h.controller;
  await c.initialize(); h.verify(() => pending.promise);
  const action = c.unlock(); const before = c.snapshot();
  let notifications = 0; c.subscribe(() => notifications++); c.dispose();
  pending.resolve({ success: true }); await action;
  assert.deepEqual(c.snapshot(), before);
  assert.equal(notifications, 0);
});

test('disabling requires fresh verification; failure cannot save opt-out', async () => {
  const h = harness(), c = h.controller; await h.open();
  h.verify(async () => ({ success: false, needsDeviceSecurity: false }));
  await c.setEnabled(false);
  assert.equal(h.calls, 2);
  assert.deepEqual(h.writes, []);
  assert.equal(c.snapshot().enabled, true);
  assert.equal(c.snapshot().covered, true);
});

test('verified disable saves opt-out and allows capture; enabling blocks capture', async () => {
  const h = harness(), c = h.controller; await h.open();
  await c.setEnabled(false);
  assert.equal(c.snapshot().enabled, false);
  assert.equal(c.snapshot().covered, false);
  assert.equal(h.saved, false);
  assert.deepEqual(h.captures, [true, false]);
  await c.setEnabled(true);
  assert.equal(h.saved, true);
  assert.equal(c.snapshot().enabled, true);
  assert.equal(c.snapshot().covered, false);
  assert.deepEqual(h.captures, [true, false, true]);
});

for (const previous of [true, false]) {
  test(`failed preference write retains prior policy (${previous})`, async () => {
    const h = harness(previous), c = h.controller; await h.open();
    h.writeFailures(1); await c.setEnabled(!previous);
    assert.equal(c.snapshot().enabled, previous);
    assert.equal(h.saved, previous);
    assert.equal(h.captures.at(-1), previous);
    assert.ok(c.snapshot().error);
  });
  test(`failed capture change restores prior policy (${previous})`, async () => {
    const h = harness(previous), c = h.controller; await h.open();
    h.captureFailures(true, false); await c.setEnabled(!previous);
    assert.equal(c.snapshot().enabled, previous);
    assert.equal(h.saved, previous);
    assert.equal(h.captures.at(-1), previous);
    assert.ok(c.snapshot().error);
  });
}

test('failed capture rollback stays covered even with saved opt-out', async () => {
  const h = harness(false), c = h.controller; await h.open();
  h.captureFailures(true, true); await c.setEnabled(true);
  assert.equal(c.snapshot().enabled, false);
  assert.equal(c.snapshot().covered, true);
  await c.unlock();
  assert.equal(c.snapshot().covered, true);
});

test('subscribers receive current policy and can unsubscribe', async () => {
  const h = harness(), c = h.controller;
  const covers: boolean[] = [];
  const unsubscribe = c.subscribe(() => covers.push(c.snapshot().covered));
  await h.open(); assert.equal(covers.at(-1), false);
  unsubscribe(); c.setForeground(false);
  assert.equal(covers.at(-1), false);
});

test('Retry restores prior protection instead of trusting a partially saved opt-out', async () => {
  const h = harness(), c = h.controller; await h.open();
  h.writeFailures(2); h.partialWrite(); await c.setEnabled(false);
  assert.equal(h.saved, false);
  assert.equal(c.snapshot().covered, true);
  assert.equal(c.snapshot().ready, false);
  await c.initialize();
  assert.equal(h.saved, true);
  assert.equal(c.snapshot().enabled, true);
  assert.equal(c.snapshot().covered, true);
  await c.unlock(); assert.equal(c.snapshot().covered, false);
});

test('a pending or failed disable never reveals records before policy is saved', async () => {
  const write = deferred<void>(), started = deferred<void>(), captures: boolean[] = [];
  const c = createAppUnlock({
    readEnabled: async () => true,
    writeEnabled: async enabled => { if (!enabled) { started.resolve(); await write.promise; } },
    authenticate: async () => ({ success: true }),
    setCaptureBlocked: async value => { captures.push(value); }, now: () => 0,
  });
  await c.initialize(); await c.unlock();
  const action = c.setEnabled(false); await started.promise;
  assert.equal(c.snapshot().enabled, true);
  assert.equal(c.snapshot().covered, true);
  assert.deepEqual(captures, [true]);
  write.reject(Error('write failed')); await action;
  assert.equal(c.snapshot().covered, true);
  assert.equal(c.snapshot().enabled, true);
});

test('enabling cannot report protection saved without device security', async () => {
  const h = harness(false), c = h.controller; await h.open();
  h.verify(async () => ({ success: false, needsDeviceSecurity: true }));
  await c.setEnabled(true);
  assert.equal(c.snapshot().enabled, false);
  assert.equal(h.saved, false);
  assert.deepEqual(h.writes, []);
  assert.ok(c.snapshot().error);
  h.verify(async () => ({ success: true })); await c.setEnabled(true);
  assert.equal(c.snapshot().enabled, true);
});
