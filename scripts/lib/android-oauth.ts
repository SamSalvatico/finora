import { readFileSync } from "node:fs";

/** Read only the public client ID into the Android build environment. */
export function androidWebClientId(
  explicit: string | undefined,
  path: string,
): string {
  const message =
    "Configure a public Google web client ID with EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID or .drive/desktop-client.json before building Android.";
  let value: unknown = explicit;
  if (value === undefined) {
    try {
      value = JSON.parse(readFileSync(path, "utf8")).webClientId;
    } catch {
      throw new Error(message);
    }
  }
  if (
    typeof value !== "string" ||
    !/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(value)
  )
    throw new Error(message);
  return value;
}
