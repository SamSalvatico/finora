import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { androidWebClientId } from "../scripts/lib/android-oauth.ts";

const clientId = "123-mobile.apps.googleusercontent.com";

test("Android builds use only the public OAuth client from desktop configuration", () => {
  const dir = mkdtempSync(join(tmpdir(), "android-oauth-"));
  try {
    const path = join(dir, "desktop-client.json");
    writeFileSync(
      path,
      JSON.stringify({
        webClientId: clientId,
        clientSecret: "must-stay-private",
      }),
    );
    assert.equal(androidWebClientId(undefined, path), clientId);
    assert.equal(
      androidWebClientId("456-explicit.apps.googleusercontent.com", path),
      "456-explicit.apps.googleusercontent.com",
    );
    writeFileSync(
      path,
      JSON.stringify({ webClientId: "bad", clientSecret: "must-stay-private" }),
    );
    assert.throws(
      () => androidWebClientId(undefined, path),
      (error: Error) => {
        assert.match(error.message, /public Google web client ID/);
        assert.doesNotMatch(error.message, /must-stay-private/);
        return true;
      },
    );
    assert.throws(
      () => androidWebClientId("bad", path),
      /public Google web client ID/,
    );
    assert.throws(
      () => androidWebClientId(undefined, join(dir, "missing.json")),
      /EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID/,
    );
    writeFileSync(path, "malformed private configuration");
    assert.throws(
      () => androidWebClientId(undefined, path),
      /public Google web client ID/,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
