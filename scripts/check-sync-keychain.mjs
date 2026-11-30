import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createKeychainStore } from "../apps/api/src/sync/keychain.ts";
const vault = createKeychainStore({
    namespace: "app.financiallife.sync.check",
  }),
  id = randomUUID();
try {
  assert.ok((await vault.get(id)) === null);
  const first = randomBytes(48).toString("base64url");
  await vault.set(id, first);
  assert.ok((await vault.get(id)) === first);
  const second = randomBytes(32).toString("hex");
  await vault.set(id, second);
  assert.ok((await vault.get(id)) === second);
  await vault.delete(id);
  assert.ok((await vault.get(id)) === null);
  console.log(
    "Disposable Keychain write, update, read-back and deletion passed. No credentials were printed.",
  );
} finally {
  await vault.delete(id);
}
