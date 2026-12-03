import { assertDriveScopes } from "../../packages/sync/src/scopes.ts";
import { isTemporaryStatus, readSyncJson, syncFetch, TemporarySyncError } from "../../packages/sync/src/network.ts";
import { createServer } from "node:http";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { spawn } from "node:child_process";
const scope = "https://www.googleapis.com/auth/drive.file";
const tokenEndpoint = "https://oauth2.googleapis.com/token";
function browser(url) {
  return new Promise((resolve, reject) => {
    const command =
      process.platform === "darwin"
        ? "open"
        : process.platform === "win32"
          ? "rundll32"
          : "xdg-open";
    const args =
      process.platform === "win32"
        ? ["url.dll,FileProtocolHandler", url]
        : [url];
    const child = spawn(command, args, { stdio: "ignore" });
    child.once("error", reject);
    child.once("exit", (code) =>
      code === 0
        ? resolve()
        : reject(new Error("Could not open the system browser")),
    );
  });
}
async function exchange(config, parameters, fetcher) {
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const body = new URLSearchParams({
      ...parameters,
      client_id: config.clientId,
      ...(config.clientSecret ? { client_secret: config.clientSecret } : {}),
    });
    const response = await syncFetch(fetcher, tokenEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: controller.signal,
    });
    if (!response.ok) {
      // Only known codes can reach the terminal. Provider descriptions can contain secrets.
      const known = new Set([
        "invalid_client",
        "invalid_grant",
        "invalid_request",
        "unauthorized_client",
        "unsupported_grant_type",
        "redirect_uri_mismatch",
        "deleted_client",
        "invalid_scope",
        "access_denied",
        "server_error",
        "temporarily_unavailable",
      ]);
      let code = "unknown_oauth_error";
      try {
        const value = await response.json();
        if (known.has(value?.error)) code = value.error;
      } catch {
        /* Non-JSON error bodies must not enter the terminal. */
      }
      const stage =
        parameters.grant_type === "refresh_token"
          ? "refresh-token"
          : "authorization-code";
      const action =
        code === "invalid_client"
          ? process.env.FINANCIAL_LIFE_LAUNCHER === "1"
            ? "Ask the app distributor to correct the Google sign-in configuration."
            : "Check the Desktop OAuth client ID and its matching secret. Re-run bash scripts/setup-google-drive.sh to correct them."
          : "Retry authorization and check the OAuth client configuration.";
      const ExchangeError = isTemporaryStatus(response.status) ? TemporarySyncError : Error;
      throw new ExchangeError(
        `Google ${stage} exchange failed (HTTP ${response.status}; ${code}). ${action}`,
      );
    }
    const value = await readSyncJson(response);
    if (typeof value.access_token !== "string" || !value.access_token)
      throw new Error("Google did not return an access token");
    if (value.scope !== undefined) assertDriveScopes(value.scope);
    return {
      accessToken: value.access_token,
      ...(typeof value.refresh_token === "string"
        ? { refreshToken: value.refresh_token }
        : {}),
    };
  } finally {
    clearTimeout(timeout);
  }
}
/** Owner-triggered verification only: tokens remain in process memory. */
export async function authorizeDesktop(
  config,
  { open = browser, fetcher = fetch, timeoutMs = 300000 } = {},
) {
  if (!config.clientId)
    throw new Error("Set the desktop OAuth client ID first");
  const state = randomBytes(32).toString("base64url"),
    verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address(),
    redirect = `http://127.0.0.1:${address.port}/oauth2/callback`;
  let timer;
  try {
    const code = await new Promise((resolve, reject) => {
      let completed = false;
      const done = (error, value) => {
        if (completed) return;
        completed = true;
        clearTimeout(timer);
        error ? reject(error) : resolve(value);
      };
      timer = setTimeout(
        () => done(new Error("Google authorization timed out")),
        timeoutMs,
      );
      server.on("request", (request, response) => {
        let url;
        try {
          url = new URL(request.url ?? "", redirect);
        } catch {
          response.writeHead(400);
          response.end("Invalid callback URL");
          return;
        }
        const received = url.searchParams.get("state") ?? "";
        if (
          request.method !== "GET" ||
          url.pathname !== "/oauth2/callback" ||
          request.headers.host !== `127.0.0.1:${address.port}` ||
          !/^[A-Za-z0-9_-]{43}$/.test(received) ||
          received.length !== state.length ||
          !timingSafeEqual(Buffer.from(received), Buffer.from(state))
        ) {
          response.writeHead(400, { "Content-Type": "text/plain" });
          response.end("Invalid authorization callback");
          return;
        }
        if (url.searchParams.has("error")) {
          response.end("Authorization cancelled. Return to Financial Life. You can close this tab.");
          done(new Error("Google authorization was cancelled"));
          return;
        }
        const code = url.searchParams.get("code");
        if (!code || code.length > 4096) {
          response.writeHead(400);
          response.end("Missing authorization code");
          return;
        }
        response.end(
          "Authorization code received. Return to Financial Life for the sign-in result. You can close this tab.",
        );
        done(null, code);
      });
      const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      for (const [k, v] of Object.entries({
        client_id: config.clientId,
        redirect_uri: redirect,
        response_type: "code",
        scope,
        access_type: "offline",
        prompt: "consent",
        state,
        code_challenge: challenge,
        code_challenge_method: "S256",
      }))
        url.searchParams.set(k, v);
      Promise.resolve(open(url.toString())).catch((error) => done(error));
    });
    return await exchange(
      config,
      {
        grant_type: "authorization_code",
        code,
        code_verifier: verifier,
        redirect_uri: redirect,
      },
      fetcher,
    );
  } finally {
    clearTimeout(timer);
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}
export async function refreshAccessToken(
  config,
  refreshToken,
  fetcher = fetch,
) {
  if (!refreshToken)
    throw new Error(
      "Google refresh token is unavailable. Grant offline access again.",
    );
  return (
    await exchange(
      config,
      { grant_type: "refresh_token", refresh_token: refreshToken },
      fetcher,
    )
  ).accessToken;
}
