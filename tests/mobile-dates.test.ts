import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateForPicker, dateFromPicker } from '../apps/mobile/src/dates.ts';

test('calendar selection preserves the local day across time zones', () => {
  const previous = process.env.TZ;
  try {
    for (const zone of ['Pacific/Kiritimati', 'America/Los_Angeles', 'Europe/Rome']) {
      process.env.TZ = zone;
      assert.equal(dateFromPicker(new Date(2026, 0, 2, 0, 30)), '2026-01-02', zone);
      assert.equal(dateFromPicker(new Date(2026, 0, 2, 23, 30)), '2026-01-02', zone);
      const current = dateForPicker('2024-02-29');
      assert.deepEqual([current.getFullYear(), current.getMonth(), current.getDate()], [2024, 1, 29], zone);
    }
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test('blank and invalid date drafts open the calendar at today without changing the fallback', () => {
  const today = new Date(2026, 10, 7, 9, 15);
  for (const draft of ['', '2026-0', '2026-02-29', '2026-13-01']) {
    const result = dateForPicker(draft, today);
    assert.equal(result.getTime(), today.getTime(), draft);
    assert.notEqual(result, today, 'The picker must not share the fallback Date');
  }
  assert.deepEqual([today.getHours(), today.getMinutes()], [9, 15]);
});

test('existing dates retain leap days and years below 100', () => {
  const fallback = new Date(2026, 0, 1);
  const leap = dateForPicker('2024-02-29', fallback);
  assert.deepEqual([leap.getFullYear(), leap.getMonth(), leap.getDate()], [2024, 1, 29]);
  const early = dateForPicker('0099-02-03', fallback);
  assert.equal(early.getFullYear(), 99);
  assert.equal(dateFromPicker(early), '0099-02-03');
  assert.deepEqual([fallback.getFullYear(), fallback.getMonth(), fallback.getDate()], [2026, 0, 1]);
});
