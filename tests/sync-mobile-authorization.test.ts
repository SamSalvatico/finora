import { test } from "node:test";
import assert from "node:assert/strict";
import { createMobileAuthorization } from "../apps/mobile/src/sync/authorization.ts";
test("mobile authorization requires explicit sign-in, verifies scope, and releases operation tokens after cancellation or failure", async () => {
  let signIns = 0,
    cancelled = false,
    revoked = false,
    verified = 0;
  const auth = createMobileAuthorization({
    provider: {
      configure: () => {},
      signIn: async () => {
        signIns++;
        return !cancelled;
      },
      requestAccess: async () => "fictional-token",
      accessToken: async () => {
        if (revoked) throw new Error("private-token-details");
        return "fictional-token";
      },
      signOut: async () => {},
    },
    verify: async () => {
      verified++;
    },
  });
  assert.equal(signIns, 0);
  const client = "123-test.apps.googleusercontent.com";
  assert.deepEqual(await auth.signIn(client), { connected: true });
  let applied = 0;
  await auth.withAccess(client, async () => {
    assert.ok((await auth.accessToken()) === "fictional-token");
    applied++;
  });
  await assert.rejects(() => auth.accessToken(), /operation/);
  cancelled = true;
  assert.deepEqual(await auth.signIn(client), {
    connected: false,
    cancelled: true,
  });
  revoked = true;
  await assert.rejects(
    () =>
      auth.withAccess(client, async () => {
        applied++;
      }),
    (e) => {
      assert.ok(e instanceof Error && !e.message.includes("private-token"));
      return true;
    },
  );
  assert.equal(applied, 1);
  assert.equal(signIns, 2);
  assert.equal(verified, 2);
});
