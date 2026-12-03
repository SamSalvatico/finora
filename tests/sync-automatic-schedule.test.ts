import assert from "node:assert/strict";
import { test } from "node:test";
import { scheduleAutomaticSync } from "../packages/sync/src/automatic.ts";

test("the automatic schedule waits for an active app and backs off after a failed exchange", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  let active = false, checks = 0, exchanges = 0, revision = 1;
  const stop = scheduleAutomaticSync({
    active: () => active,
    ready: async () => { checks++; return revision; },
    exchange: async () => {
      exchanges++;
      if (exchanges === 1) throw new Error("offline");
    },
  });
  const tick = async (ms: number) => {
    t.mock.timers.tick(ms);
    await Promise.resolve();
    await Promise.resolve();
  };
  await tick(3000);
  assert.equal(checks, 0);
  active = true;
  await tick(2999);
  assert.equal(exchanges, 0);
  await tick(1);
  assert.equal(exchanges, 0);
  revision++;
  await tick(3000);
  assert.equal(exchanges, 0);
  await tick(3000);
  assert.equal(exchanges, 1);
  await tick(3000);
  assert.equal(exchanges, 1);
  await tick(27000);
  assert.equal(exchanges, 2);
  stop();
  await tick(30000);
  assert.equal(exchanges, 2);
});
