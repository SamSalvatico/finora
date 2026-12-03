import { test } from "node:test";
import assert from "node:assert/strict";
import { createMobileAuthorization } from "../apps/mobile/src/sync/authorization.ts";
import { TemporarySyncError } from "../packages/sync/src/network.ts";

test("mobile sign-in state clears after sign-out, cancellation, and revoked access", async () => {
  let cancelled = false,
    revoked = false;
  const auth = createMobileAuthorization({
    provider: {
      configure() {},
      signIn: async () => !cancelled,
      requestAccess: async () => "fictional-token",
      accessToken: async () => {
        if (revoked) throw new Error("revoked");
        return "fictional-token";
      },
      signOut: async () => {},
    },
    verify: async () => {},
  });
  const client = "123-mobile.apps.googleusercontent.com";
  assert.equal(auth.isSignedIn(), false);
  await assert.rejects(
    () => auth.signIn(""),
    /EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID/,
  );
  await auth.signIn(client);
  assert.equal(auth.isSignedIn(), true);
  await assert.rejects(() => auth.accessToken(), /sync operation/);
  await auth.signOut();
  assert.equal(auth.isSignedIn(), false);
  await auth.signIn(client);
  cancelled = true;
  await auth.signIn(client);
  assert.equal(auth.isSignedIn(), false);
  cancelled = false;
  await auth.signIn(client);
  revoked = true;
  await assert.rejects(
    () => auth.withAccess(client, async () => {}),
    /Sign in again/,
  );
  assert.equal(auth.isSignedIn(), false);
});

test("automatic mobile authorization uses a retained session and keeps it through a temporary failure", async () => {
  let stored = false, offline = false, interactive = 0;
  const auth = createMobileAuthorization({
    provider: {
      configure() {},
      hasSession: () => stored,
      signIn: async () => { interactive++; return true; },
      requestAccess: async () => { interactive++; return "fictional-token"; },
      accessToken: async () => {
        if (offline) throw new TemporarySyncError("Offline");
        return "fictional-token";
      },
      signOut: async () => {},
    },
    verify: async () => {},
  });
  const client = "123-mobile.apps.googleusercontent.com";
  assert.equal(auth.isSignedIn(), false);
  stored = true;
  assert.equal(auth.isSignedIn(), true);
  offline = true;
  await assert.rejects(() => auth.withAccess(client, auth.accessToken, true), TemporarySyncError);
  assert.equal(auth.isSignedIn(), true);
  offline = false;
  assert.equal(await auth.withAccess(client, auth.accessToken, true), "fictional-token");
  assert.equal(interactive, 0);
});
