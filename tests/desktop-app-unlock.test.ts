import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDesktopUnlock, pinStorageKey } from '../apps/web/src/app-unlock.ts';

function fixture() {
  const values = new Map<string, string>();
  let time = 1_000;
  let tail = Promise.resolve();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
  const options = {
    storage, crypto: globalThis.crypto, now: () => time, visible: () => true,
    exclusive: <T>(action: () => Promise<T>): Promise<T> => {
      const result = tail.then(action);
      tail = result.then(() => {}, () => {});
      return result;
    },
  };
  const create = () => { const app = createDesktopUnlock(options); app.initialize(); return app; };
  return { create, values, storage, options, advance: (ms: number) => { time += ms; } };
}

test('requires confirmed six-digit setup, stores only a salted verifier, and reloads locked', async () => {
  const f = fixture(), app = f.create();
  assert.equal(app.snapshot().mode, 'setup');
  assert.equal(app.requestEpoch(), null);
  assert.equal(await app.setup('123', '123'), false);
  assert.equal(await app.setup('123456', '654321'), false);
  assert.equal(f.values.size, 0);
  assert.equal(await app.setup('123456', '123456'), true);
  assert.equal(app.snapshot().covered, false);
  const saved = f.values.get(pinStorageKey)!;
  assert.ok(!saved.includes('123456'));
  const other = f.create();
  assert.equal(other.snapshot().mode, 'locked');
  assert.equal(await other.unlock('654321'), false);
  assert.equal(await other.unlock('123456'), true);
});

test('covers and blocks requests immediately, allows short returns, and locks at 30 seconds', async () => {
  const f = fixture(), app = f.create();
  await app.setup('123456', '123456');
  const epoch = app.requestEpoch();
  app.setVisible(false);
  assert.equal(app.snapshot().covered, true);
  assert.equal(app.requestEpoch(), null);
  f.advance(29_999); app.setVisible(true);
  assert.equal(app.snapshot().covered, false);
  assert.notEqual(app.requestEpoch(), epoch);
  app.setVisible(false); f.advance(30_000); app.setVisible(true);
  assert.equal(app.snapshot().mode, 'locked');
  assert.equal(app.requestEpoch(), null);
});

test('tabs unlock separately; attempts and the 30-second cooldown are shared', async () => {
  const f = fixture(), first = f.create();
  await first.setup('123456', '123456');
  const second = f.create();
  assert.equal(second.requestEpoch(), null);
  for (let n = 0; n < 5; n++) await (n % 2 ? first.changePin('000000', '654321', '654321') : second.unlock('000000'));
  assert.equal(await second.unlock('123456'), false);
  assert.equal(second.snapshot().retryAt, 31_000);
  f.advance(30_000);
  assert.equal(await second.unlock('123456'), true);
  assert.equal(first.snapshot().mode, 'unlocked');
  assert.equal(await second.lockAll(), true);
  first.refresh();
  assert.equal(first.snapshot().mode, 'locked');
  assert.equal(second.snapshot().mode, 'locked');
});

test('changing PIN verifies the current PIN and locks existing tabs', async () => {
  const f = fixture(), first = f.create();
  await first.setup('123456', '123456');
  const second = f.create(); await second.unlock('123456');
  assert.equal(await first.changePin('000000', '654321', '654321'), false);
  assert.equal(await first.changePin('123456', '654321', '654321'), true);
  assert.equal(first.snapshot().mode, 'locked');
  // The request guard must notice a cross-tab change even before its storage event.
  assert.equal(second.requestEpoch(), null);
  assert.equal(await second.unlock('123456'), false);
  assert.equal(await second.unlock('654321'), true);
});

test('invalid or unavailable storage fails closed; removing setup never preserves an unlock', async () => {
  const f = fixture(); f.values.set(pinStorageKey, '{invalid');
  const invalid = f.create();
  assert.equal(invalid.snapshot().mode, 'error');
  assert.equal(invalid.requestEpoch(), null);
  f.values.clear(); invalid.initialize();
  await invalid.setup('123456', '123456');
  f.values.clear();
  assert.equal(invalid.requestEpoch(), null);
  assert.equal(invalid.snapshot().mode, 'setup');
  const unavailable = createDesktopUnlock({ ...f.options, storage: {
    getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); },
  } });
  unavailable.initialize();
  assert.equal(unavailable.snapshot().mode, 'error');
  assert.equal(unavailable.requestEpoch(), null);
});

test('concurrent setup cannot overwrite another tab, and hiding during verification cannot unlock', async () => {
  const f = fixture(), first = f.create(), second = f.create();
  const results = await Promise.all([first.setup('123456', '123456'), second.setup('654321', '654321')]);
  assert.deepEqual(results, [true, false]);
  const pending = second.unlock('123456');
  second.setVisible(false);
  assert.equal(await pending, false);
  second.setVisible(true);
  assert.equal(second.snapshot().mode, 'locked');
  assert.equal(await second.unlock('123456'), true);
});

test('reads wait locally for unlock without queuing writes or unlocking another tab', async () => {
  const f = fixture(), app = f.create();
  let resumed = false;
  const waiting = app.waitForAccess().then(() => { resumed = true; });
  await Promise.resolve(); assert.equal(resumed, false);
  await app.setup('123456', '123456'); await waiting;
  assert.equal(resumed, true);
  app.setVisible(false);
  const abort = new AbortController();
  const aborted = app.waitForAccess(abort.signal);
  abort.abort();
  await assert.rejects(aborted, { name: 'AbortError' });
});

test('default clock observes the current Date.now function when the page clock changes', async t => {
  const f = fixture();
  const app = createDesktopUnlock({ ...f.options, now: undefined });
  app.initialize(); await app.setup('123456', '123456');
  let time = Date.now();
  t.mock.method(Date, 'now', () => time);
  app.setVisible(false); time += 30_000; app.setVisible(true);
  assert.equal(app.snapshot().mode, 'locked');
});
