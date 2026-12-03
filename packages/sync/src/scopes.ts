import { isTemporaryStatus, readSyncJson, syncFetch, TemporarySyncError } from "./network.ts";

const drive = "https://www.googleapis.com/auth/drive.file";
const allowed = new Set([
  drive,
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
]);
export function assertDriveScopes(value: unknown): void {
  if (typeof value !== "string")
    throw new Error("Drive scope evidence is missing");
  const scopes = value.trim().split(/\s+/);
  if (!scopes.includes(drive) || scopes.some((scope) => !allowed.has(scope)))
    throw new Error(
      "This probe requires only drive.file and basic identity scopes. Revoke broader grants and reconnect.",
    );
}
export async function verifyDriveToken(
  token: string,
  fetcher: (url: string, init?: RequestInit) => Promise<Response> = fetch,
): Promise<void> {
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await syncFetch(fetcher, "https://oauth2.googleapis.com/tokeninfo", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        Authorization: "Bearer " + token,
      },
      signal: controller.signal,
    });
    if (isTemporaryStatus(response.status))
      throw new TemporarySyncError("Google could not verify access. Pending changes were retained.");
    if (!response.ok)
      throw new Error("Google could not verify this access token");
    assertDriveScopes((await readSyncJson(response)).scope);
  } finally {
    clearTimeout(timeout);
  }
}
