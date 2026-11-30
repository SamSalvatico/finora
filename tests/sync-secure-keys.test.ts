import { test } from "node:test";
import assert from "node:assert/strict";
import { createSecureKeys } from "../packages/sync/src/secure-keys.ts";
test("platform keys validate and verify secure storage outside financial data", async () => {
  const values = new Map<string, string>();
  let drop = false;
  const keys = createSecureKeys({
    get: async (id) => values.get(id) ?? null,
    set: async (id, value) => {
      if (!drop) values.set(id, value);
    },
    delete: async (id) => {
      values.delete(id);
    },
  });
  const key = new Uint8Array(32).fill(17);
  assert.equal(await keys.getKey("dataset"), null);
  await keys.setKey("dataset", key);
  assert.ok((await keys.getKey("dataset"))!.every((b) => b === 17));
  await keys.deleteKey("dataset");
  assert.equal(await keys.getKey("dataset"), null);
  drop = true;
  await assert.rejects(() => keys.setKey("dataset", key), /retain/);
  await assert.rejects(() => keys.setKey("dataset", new Uint8Array(4)), /key/);
});
