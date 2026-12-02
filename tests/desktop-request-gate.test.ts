import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appUnlock } from '../apps/web/src/app-unlock.ts';
import { request, setDatasetGeneration } from '../apps/web/src/api.ts';

test('locked writes never reach fetch', async t => {
  t.mock.method(appUnlock, 'requestEpoch', () => null);
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  await assert.rejects(request('/api/accounts', { method: 'POST', body: '{}' }), { code: 'app_locked' });
  assert.equal(fetch.mock.callCount(), 0);
});

test('reads wait locally and only reach fetch after access resumes', async t => {
  let release!: () => void;
  const pause = new Promise<void>(resolve => { release = resolve; });
  t.mock.method(appUnlock, 'waitForAccess', () => pause);
  t.mock.method(appUnlock, 'requestEpoch', () => 1);
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ value: 'ready' }));
  const reading = request('/api/accounts');
  await Promise.resolve();
  assert.equal(fetch.mock.callCount(), 0);
  release();
  assert.deepEqual(await reading, { value: 'ready' });
  assert.equal(fetch.mock.callCount(), 1);
});

test('a write response across an access change is uncertain and is never replayed', async t => {
  let release!: () => void, epoch = 1;
  const pause = new Promise<void>(resolve => { release = resolve; });
  t.mock.method(appUnlock, 'requestEpoch', () => epoch);
  const fetch = t.mock.method(globalThis, 'fetch', async () => { await pause; return Response.json({ saved: true }); });
  const writing = request('/api/accounts', { method: 'POST', body: '{}' });
  epoch++; release();
  await assert.rejects(writing, { code: 'app_locked' });
  assert.equal(fetch.mock.callCount(), 1);
});

test('a read parsed before locking cannot return an old dataset after replacement', async t => {
  let release!: () => void, paused!: () => void, waits = 0;
  const pause = new Promise<void>(resolve => { release = resolve; });
  const reachedPause = new Promise<void>(resolve => { paused = resolve; });
  t.mock.method(appUnlock, 'requestEpoch', () => 1);
  t.mock.method(appUnlock, 'waitForAccess', async () => { if (++waits === 3) { paused(); await pause; } });
  t.mock.method(globalThis, 'fetch', async () => Response.json({ generation: 'old' }, { headers: { 'x-dataset-generation': 'old' } }));
  setDatasetGeneration('old');
  const reading = request('/api/backups/status');
  await reachedPause;
  setDatasetGeneration('new'); release();
  await assert.rejects(reading, { code: 'dataset_replaced' });
});
