import { readFileSync, writeFileSync, chmodSync } from "node:fs";
import { parseEnv } from "node:util";
import { resolve } from "node:path";
const directory = resolve(import.meta.dirname, "../.drive"),
  values = parseEnv(readFileSync(resolve(directory, "setup.env"), "utf8"));
for (const name of [
  "GOOGLE_DESKTOP_CLIENT_ID",
  "GOOGLE_WEB_CLIENT_ID",
  "GOOGLE_ANDROID_PROBE_CLIENT_ID",
])
  if (
    !/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(
      values[name] ?? "",
    )
  )
    throw new Error("Check " + name + " in .drive/setup.env");
if (!values.GOOGLE_DESKTOP_CLIENT_SECRET)
  throw new Error("Desktop client secret is missing");
writeFileSync(
  resolve(directory, "desktop-client.json"),
  JSON.stringify(
    {
      clientId: values.GOOGLE_DESKTOP_CLIENT_ID,
      clientSecret: values.GOOGLE_DESKTOP_CLIENT_SECRET,
      webClientId: values.GOOGLE_WEB_CLIENT_ID,
    },
    null,
    2,
  ) + "\n",
  { mode: 0o600 },
);
chmodSync(resolve(directory, "desktop-client.json"), 0o600);
console.log(
  "Private OAuth configuration written to .drive/desktop-client.json. No tokens were saved.",
);
