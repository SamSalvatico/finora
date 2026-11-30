import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import {
  fileEnvelopeStore,
  freezeProbeReply,
} from "../apps/mobile/src/drive-pending.ts";
import { seal, unseal } from "../packages/sync/src/crypto.ts";
import { freezeEnvelope } from "../packages/sync/src/pending.ts";
import { nodeCrypto } from "../packages/sync/src/node-crypto.ts";
import { makeBatch, canonical } from "../packages/sync/src/protocol.ts";

test("native file store awaits completed write and rename before returning frozen reply bytes", async () => {
  const files = new Map<string, string>(),
    events: string[] = [],
    operations: Promise<void>[] = [];
  class File {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    get exists() {
      return files.has(this.uri);
    }
    async text() {
      return files.get(this.uri)!;
    }
    create() {
      files.set(this.uri, "");
    }
    write(value: string) {
      const operation = delay(20).then(() => {
        files.set(this.uri, value);
        events.push("write");
      });
      operations.push(operation);
      return operation;
    }
    move(destination: File) {
      const operation = delay(10).then(() => {
        files.set(destination.uri, files.get(this.uri)!);
        files.delete(this.uri);
        this.uri = destination.uri;
        events.push("move");
      });
      operations.push(operation);
      return operation;
    }
    delete() {
      files.delete(this.uri);
    }
  }
  const store = fileEnvelopeStore((name) => new File(name)),
    key = new Uint8Array(32).fill(1);
  const batch = makeBatch(
    { datasetId: "native-file-test", generationId: "fictional" },
    [],
    [],
  );
  try {
    const frozen = await freezeEnvelope(nodeCrypto, key, batch, store);
    assert.deepEqual(events, ["write", "move"]);
    assert.equal(await store.read(batch.id), canonical(frozen));
    const restarted = fileEnvelopeStore((name) => new File(name));
    assert.deepEqual(
      await freezeEnvelope(nodeCrypto, key, batch, restarted),
      frozen,
    );
    assert.deepEqual(events, ["write", "move"]);
    assert.equal(files.size, 1);
  } finally {
    await Promise.allSettled(operations);
  }
});

test("legacy empty or truncated reply is quarantined only after remote state is checked", async () => {
  const key = new Uint8Array(32).fill(2),
    batch = makeBatch(
      { datasetId: "legacy-probe", generationId: "fictional" },
      [],
      [],
    );
  const remote = canonical(await seal(nodeCrypto, key, batch));
  for (const value of [remote, null]) {
    let saved: string | null = "",
      old: string | null = null;
    const store = {
      read: async () => saved,
      writeOnce: async (_id: string, bytes: string) => {
        assert.equal(saved, null);
        saved = bytes;
      },
      quarantine: async () => {
        old = saved;
        saved = null;
      },
      needsRecovery: () => old !== null && saved === null,
    };
    const result = await freezeProbeReply(
      nodeCrypto,
      key,
      batch,
      store,
      async () => {
        assert.equal(saved, "");
        return value;
      },
    );
    assert.equal(old, "");
    assert.deepEqual(await unseal(nodeCrypto, key, result, batch), batch);
    if (value !== null) assert.equal(canonical(result), remote);
    assert.equal(saved, canonical(result));
  }
  for (const readRemote of [
    async () => {
      throw new Error("network unavailable");
    },
    async () => '{"invalid":true}',
  ]) {
    let saved: string | null = '{"truncated"';
    const store = {
      read: async () => saved,
      writeOnce: async () => {
        throw new Error("must not write");
      },
      quarantine: async () => {
        saved = null;
      },
      needsRecovery: () => false,
    };
    await assert.rejects(() =>
      freezeProbeReply(nodeCrypto, key, batch, store, readRemote),
    );
    assert.equal(saved, '{"truncated"');
  }
  let saved: string | null = "",
    quarantined = false,
    fail = true,
    reads = 0;
  const interrupted = {
    read: async () => saved,
    writeOnce: async (_id: string, bytes: string) => {
      saved = bytes;
    },
    quarantine: async () => {
      saved = null;
      quarantined = true;
      if (fail) throw new Error("interrupted after quarantine");
    },
    needsRecovery: () => quarantined && saved === null,
  };
  const readRemote = async () => {
    reads++;
    return remote;
  };
  await assert.rejects(() =>
    freezeProbeReply(nodeCrypto, key, batch, interrupted, readRemote),
  );
  fail = false;
  assert.equal(
    canonical(
      await freezeProbeReply(nodeCrypto, key, batch, interrupted, readRemote),
    ),
    remote,
  );
  assert.equal(reads, 2);
});
