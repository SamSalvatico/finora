import { test } from "node:test";
import assert from "node:assert/strict";
import { createKeychainStore } from "../apps/api/src/sync/keychain.ts";

test("keychain writes send secrets through stdin, verify retention, and never put values in process arguments", async () => {
  const secret = 'fictional-token-with-quote\" and newline\n',
    calls: { args: string[]; input?: string }[] = [];
  let stored: string | null = null;
  const vault = createKeychainStore({
    platform: "darwin",
    run: async (args, input) => {
      calls.push({ args, input });
      assert.ok(
        !args.some(
          (a) =>
            a.includes(secret) ||
            a.includes(Buffer.from(secret).toString("base64")),
        ),
      );
      if (args.includes("-i")) {
        stored = input!.trim().split(" ").at(-1)!;
        return { code: 0, stdout: "" };
      }
      if (args[0] === "delete-generic-password") {
        stored = null;
        return { code: 0, stdout: "" };
      }
      return stored === null
        ? { code: 44, stdout: "" }
        : { code: 0, stdout: stored + "\n" };
    },
  });
  assert.equal(await vault.get("oauth"), null);
  await vault.set("oauth", secret);
  assert.ok((await vault.get("oauth")) === secret);
  assert.ok(
    calls.some((c) =>
      c.input?.includes(Buffer.from(secret).toString("base64")),
    ),
  );
  await vault.delete("oauth");
  assert.equal(await vault.get("oauth"), null);
});

test("failed or truncated keychain storage never reports success or includes process output", async () => {
  const secret = "fictional secret";
  const vault = createKeychainStore({
    platform: "darwin",
    run: async (args) => ({
      code: 0,
      stdout: args.includes("-i") ? secret : "corrupt",
    }),
  });
  await assert.rejects(
    () => vault.set("key", secret),
    (error) => {
      assert.ok(error instanceof Error && !error.message.includes(secret));
      return true;
    },
  );
  const unsupported = createKeychainStore({ platform: "linux" });
  await assert.rejects(() => unsupported.get("oauth"), /macOS/);
});
