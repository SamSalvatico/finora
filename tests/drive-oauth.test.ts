import { test } from "node:test";
import assert from "node:assert/strict";
import {
  authorizeDesktop,
  refreshAccessToken,
} from "../scripts/lib/drive-oauth.mjs";
test("loopback OAuth enforces random state and PKCE, then exchanges code without logging tokens", async () => {
  let seen = false;
  let callbackResponse: Promise<Response> | undefined;
  const tokens = await authorizeDesktop(
    { clientId: "desktop-client", clientSecret: "test-secret" },
    {
      open: async (raw) => {
        const url = new URL(raw),
          redirect = new URL(url.searchParams.get("redirect_uri")!);
        assert.equal(redirect.hostname, "127.0.0.1");
        assert.equal(url.searchParams.get("code_challenge_method"), "S256");
        assert.ok(url.searchParams.get("code_challenge"));
        const bad = await fetch(redirect + "?code=wrong&state=wrong");
        assert.equal(bad.status, 400);
        const callback = new URL(redirect);
        callback.searchParams.set("code", "test-code");
        callback.searchParams.set("state", url.searchParams.get("state")!);
        callbackResponse = fetch(callback);
        assert.equal((await callbackResponse).status, 200);
      },
      fetcher: async (_url, init) => {
        const body = new URLSearchParams(String(init?.body));
        assert.equal(body.get("code"), "test-code");
        assert.ok((body.get("code_verifier") ?? "").length >= 43);
        seen = true;
        return new Response(
          JSON.stringify({
            access_token: "access",
            refresh_token: "refresh",
            scope: "https://www.googleapis.com/auth/drive.file",
          }),
        );
      },
      timeoutMs: 3000,
    },
  );
  assert.equal(tokens.accessToken, "access");
  assert.equal(tokens.refreshToken, "refresh");
  assert.equal(seen, true);
  assert.doesNotMatch(await (await callbackResponse!).text(), /terminal/i);
});

test("packaged Google client errors direct the recipient to the distributor", async t => {
  const original = process.env.FINANCIAL_LIFE_LAUNCHER;
  process.env.FINANCIAL_LIFE_LAUNCHER = "1";
  t.after(() => {
    if (original === undefined) delete process.env.FINANCIAL_LIFE_LAUNCHER;
    else process.env.FINANCIAL_LIFE_LAUNCHER = original;
  });
  await assert.rejects(() => refreshAccessToken({clientId:"client", clientSecret:"secret"}, "refresh", async () =>
    new Response(JSON.stringify({error:"invalid_client"}), {status:401})), error => {
    assert.match(String(error), /distributor/i);
    assert.doesNotMatch(String(error), /bash|scripts\//);
    return true;
  });
});
test("loopback authorization times out without a browser callback", async () => {
  await assert.rejects(
    () =>
      authorizeDesktop(
        { clientId: "client" },
        { open: async () => {}, timeoutMs: 20 },
      ),
    /timed out/,
  );
});
test("refresh verifies the returned scope and never accepts missing tokens", async () => {
  const config = { clientId: "client", clientSecret: "secret" };
  assert.equal(
    await refreshAccessToken(
      config,
      "refresh",
      async () =>
        new Response(
          JSON.stringify({
            access_token: "fresh",
            scope: "https://www.googleapis.com/auth/drive.file",
          }),
        ),
    ),
    "fresh",
  );
  await assert.rejects(
    () =>
      refreshAccessToken(
        config,
        "refresh",
        async () =>
          new Response(JSON.stringify({ access_token: "bad", scope: "email" })),
      ),
    /scope/,
  );
});
import { spawnSync } from "node:child_process";
test("authorization-code failure reports invalid_client without response secrets", async () => {
  const secret = "test-client-secret-do-not-print";
  await assert.rejects(
    () =>
      authorizeDesktop(
        { clientId: "desktop-client", clientSecret: secret },
        {
          open: async (raw) => {
            const url = new URL(raw),
              callback = new URL(url.searchParams.get("redirect_uri")!);
            callback.searchParams.set("state", url.searchParams.get("state")!);
            callback.searchParams.set("code", "test-authorization-code");
            await fetch(callback);
          },
          fetcher: async () =>
            new Response(
              JSON.stringify({
                error: "invalid_client",
                error_description: secret,
                access_token: "test-access-token",
              }),
              { status: 401 },
            ),
          timeoutMs: 3000,
        },
      ),
    (error: Error) => {
      assert.match(
        error.message,
        /authorization-code exchange failed \(HTTP 401; invalid_client\)/,
      );
      assert.match(error.message, /matching secret/);
      assert.ok(!error.message.includes(secret));
      assert.ok(!error.message.includes("test-access-token"));
      assert.ok(!error.message.includes("test-authorization-code"));
      return true;
    },
  );
});
test("refresh failures distinguish the stage and never echo unknown OAuth errors", async () => {
  for (const body of [
    JSON.stringify({ error: "invalid_grant" }),
    JSON.stringify({
      error: "test-secret-in-error",
      error_description: "test-token-in-description",
    }),
    "<html>test-secret-in-page</html>",
  ]) {
    await assert.rejects(
      () =>
        refreshAccessToken(
          { clientId: "client" },
          "test-refresh-token",
          async () => new Response(body, { status: 400 }),
        ),
      (error: Error) => {
        assert.match(
          error.message,
          /refresh-token exchange failed \(HTTP 400;/,
        );
        if (body.includes("invalid_grant"))
          assert.match(error.message, /invalid_grant/);
        assert.ok(!error.message.includes("test-"));
        return true;
      },
    );
  }
});
test("non-ASCII callback state returns400 without crashing the loopback process", () => {
  const script = `import{authorizeDesktop}from'./scripts/lib/drive-oauth.mjs';await authorizeDesktop({clientId:'test'},{timeoutMs:2000,fetcher:async()=>new Response(JSON.stringify({access_token:'test'})),open:async raw=>{const u=new URL(raw),r=new URL(u.searchParams.get('redirect_uri'));const bad=new URL(r);bad.searchParams.set('state','é'+'a'.repeat(42));bad.searchParams.set('code','wrong');if((await fetch(bad)).status!==400)throw new Error('bad status');const good=new URL(r);good.searchParams.set('state',u.searchParams.get('state'));good.searchParams.set('code','ok');await fetch(good);}});`;
  const result = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", script],
    { cwd: process.cwd(), timeout: 4000, encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
});
