import { test } from "node:test";
import assert from "node:assert/strict";
import { nodeCrypto } from "../packages/sync/src/node-crypto.ts";
import { makeBatch } from "../packages/sync/src/protocol.ts";
import { freezeEnvelope } from "../packages/sync/src/pending.ts";
import { createDrive } from "../packages/sync/src/drive.ts";
import { TemporarySyncError } from "../packages/sync/src/network.ts";
import {
  assertDriveScopes,
  verifyDriveToken,
} from "../packages/sync/src/scopes.ts";
const key = new Uint8Array(32).fill(1),
  identity = { datasetId: "dataset", generationId: "generation" };

test("Drive throttling and interrupted token verification can be retried", async () => {
  const drive = (reason: string) => createDrive(async () => "test-token", async () =>
    Response.json({ error: { errors: [{ reason }] } }, { status: 403 }));
  await assert.rejects(() => drive("userRateLimitExceeded").accountId(), TemporarySyncError);
  await assert.rejects(() => drive("appNotAuthorizedToFile").accountId(), /Sign in and grant Drive access/);
  const interrupted = new Response(new ReadableStream({
    start(controller) { controller.error(new TypeError("Disconnected")); },
  }));
  await assert.rejects(() => verifyDriveToken("test-token", async () => interrupted), TemporarySyncError);
});
test("pending replies retain exact encrypted bytes when switching A to B to A or retrying after interruption", async () => {
  const files = new Map<string, string>(),
    store = {
      read: async (id: string) => files.get(id) ?? null,
      writeOnce: async (id: string, value: string) => {
        if (!files.has(id)) files.set(id, value);
      },
    };
  const a = makeBatch(identity, [], []),
    b = makeBatch({ ...identity, generationId: "other" }, [], []);
  const first = await freezeEnvelope(nodeCrypto, key, a, store);
  await freezeEnvelope(nodeCrypto, key, b, store);
  assert.deepEqual(await freezeEnvelope(nodeCrypto, key, a, store), first);
  const crash = {
    ...store,
    writeOnce: async (id: string, value: string) => {
      await store.writeOnce(id, value);
      throw new Error("simulated interruption after durable rename");
    },
  };
  const c = makeBatch({ ...identity, generationId: "third" }, [], []);
  await assert.rejects(() => freezeEnvelope(nodeCrypto, key, c, crash));
  const frozen = files.get(c.id);
  await freezeEnvelope(nodeCrypto, key, c, store);
  assert.equal(files.get(c.id), frozen);
});
test("probe scope evidence rejects broad Drive grants and verifies tokens through POST headers", async () => {
  const limited = "https://www.googleapis.com/auth/drive.file";
  assertDriveScopes(limited + " openid email profile");
  for (const value of [
    limited + " https://www.googleapis.com/auth/drive",
    limited + " https://www.googleapis.com/auth/drive.readonly",
    "",
    undefined,
  ])
    assert.throws(() => assertDriveScopes(value));
  await verifyDriveToken("secret", async (url, init) => {
    assert.equal(url, "https://oauth2.googleapis.com/tokeninfo");
    assert.equal(init?.method, "POST");
    assert.equal(
      new Headers(init?.headers).get("Authorization"),
      "Bearer secret",
    );
    return new Response(JSON.stringify({ scope: limited }));
  });
});
