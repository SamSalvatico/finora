import { test } from "node:test";
import assert from "node:assert/strict";
import {
  makeGeneration,
  makePublication,
  sealDocument,
  openDocument,
  selectGeneration,
  validateDocument,
} from "../packages/sync/src/generations.ts";
import { nodeCrypto } from "../packages/sync/src/node-crypto.ts";
const identity = { datasetId: "dataset", generationId: "first" },
  head = "a".repeat(64);
test("generation and publication envelopes authenticate their complete headers and reject unsupported fields", async () => {
  const key = new Uint8Array(32).fill(3),
    generation = makeGeneration(identity, [], [head]),
    publication = makePublication(identity, generation.id, [head], false);
  for (const document of [generation, publication]) {
    assert.deepEqual(validateDocument(document), document);
    const envelope = await sealDocument(nodeCrypto, key, document);
    assert.deepEqual(
      await openDocument(nodeCrypto, key, envelope, identity.datasetId),
      document,
    );
    await assert.rejects(() =>
      openDocument(
        nodeCrypto,
        new Uint8Array(32),
        envelope,
        identity.datasetId,
      ),
    );
    await assert.rejects(() =>
      openDocument(
        nodeCrypto,
        key,
        {
          ...envelope,
          kind: envelope.kind === "generation" ? "publication" : "generation",
        },
        identity.datasetId,
      ),
    );
    await assert.rejects(() =>
      openDocument(nodeCrypto, key, envelope, "another-dataset"),
    );
    assert.throws(() =>
      validateDocument({ ...document, future: "unsupported" }),
    );
  }
});
test("generation ancestry detects incomplete history and concurrent replacements without timestamps", () => {
  const root = makeGeneration(identity, [], []),
    a = makeGeneration({ ...identity, generationId: "a" }, [root.id], [head]),
    b = makeGeneration({ ...identity, generationId: "b" }, [root.id], [head]);
  assert.equal(selectGeneration([root, a]).status, "ready");
  assert.equal(selectGeneration([root, a, b]).status, "conflict");
  assert.equal(selectGeneration([a]).status, "incomplete");
  const joined = makeGeneration(
    { ...identity, generationId: "joined" },
    [a.id, b.id],
    [],
  );
  const result = selectGeneration([root, a, b, joined]);
  assert.equal(result.status, "ready");
  if (result.status === "ready") assert.equal(result.generation.id, joined.id);
  assert.throws(() => makeGeneration(identity, [], ["bad-head"]));
});
