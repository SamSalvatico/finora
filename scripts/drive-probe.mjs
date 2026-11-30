// Owner-triggered Google authorization probe. Never opens a financial database.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { authorizeDesktop, refreshAccessToken } from "./lib/drive-oauth.mjs";
import { verifyDriveToken } from "../packages/sync/src/scopes.ts";
import { createDrive } from "../packages/sync/src/drive.ts";
import { makeBatch, canonical } from "../packages/sync/src/protocol.ts";
import {
  seal,
  unseal,
  formatRecoverySecret,
  parseRecoverySecret,
} from "../packages/sync/src/crypto.ts";
import { nodeCrypto } from "../packages/sync/src/node-crypto.ts";
const directory = resolve(import.meta.dirname, "../.drive"),
  descriptorPath = resolve(directory, "probe.json");
async function main() {
  const action = process.argv[2];
  if (!["init", "verify"].includes(action))
    throw new Error("Usage: pnpm drive:probe init | verify");
  const configPath = resolve(directory, "desktop-client.json");
  if (!existsSync(configPath))
    throw new Error(
      "Run bash scripts/setup-google-drive.sh first. Desktop OAuth configuration is missing.",
    );
  const raw = JSON.parse(readFileSync(configPath, "utf8")),
    config = { clientId: raw.clientId, clientSecret: raw.clientSecret };
  console.log(
    "Opening the system browser for Google Drive authorization. No financial data is used.",
  );
  const tokens = await authorizeDesktop(config);
  // Exercise refresh as part of this gate, rather than trusting the initial sign-in alone.
  const token = await refreshAccessToken(config, tokens.refreshToken);
  await verifyDriveToken(token);
  const drive = createDrive(async () => token);
  if (action === "init") {
    let descriptor;
    if (existsSync(descriptorPath))
      descriptor = JSON.parse(readFileSync(descriptorPath, "utf8"));
    else {
      const folderId = await drive.allocateId(),
        challengeId = await drive.allocateId(),
        replyId = await drive.allocateId();
      descriptor = {
        version: 1,
        webClientId: raw.webClientId,
        datasetId: randomUUID(),
        generationId: randomUUID(),
        folderId,
        challengeId,
        replyId,
        challenge: randomUUID(),
        secret: formatRecoverySecret(await nodeCrypto.randomBytes(32)),
      };
      const batch = makeBatch(
        descriptor,
        [],
        [
          {
            table: "accounts",
            key: ["authorization-probe"],
            rows: [
              {
                id: "authorization-probe",
                name: descriptor.challenge,
                institution: "Fictional authorization check",
                kind: "bank",
                tracking_start: null,
                tracking_end: null,
                holds_cash: 1,
              },
            ],
          },
        ],
      );
      descriptor.envelope = await seal(
        nodeCrypto,
        parseRecoverySecret(descriptor.secret),
        batch,
      );
      mkdirSync(directory, { recursive: true, mode: 0o700 });
      writeFileSync(
        descriptorPath,
        JSON.stringify(descriptor, null, 2) + "\n",
        { mode: 0o600, flag: "wx" },
      );
    }
    await drive.createFolder(
      descriptor.folderId,
      "Financial Life authorization check",
    );
    await drive.createImmutable(
      descriptor.challengeId,
      descriptor.folderId,
      "challenge.flsync",
      canonical(descriptor.envelope),
    );
    if (
      !(await drive.list(descriptor.folderId)).some(
        (file) => file.id === descriptor.challengeId,
      )
    )
      throw new Error("Challenge was not present in a complete folder listing");
    console.log(
      "Desktop challenge created and refresh verified. Copy .drive/probe.json to the phone, open the Drive probe APK, and choose that file. It contains only a disposable test key and fictional data.",
    );
  } else {
    const descriptor = JSON.parse(readFileSync(descriptorPath, "utf8")),
      files = await drive.list(descriptor.folderId);
    if (!files.some((file) => file.id === descriptor.replyId))
      throw new Error(
        "No Android reply is visible. Complete the phone probe with the same Google account.",
      );
    const reply = await unseal(
      nodeCrypto,
      parseRecoverySecret(descriptor.secret),
      JSON.parse(await drive.read(descriptor.replyId)),
      descriptor,
    );
    const expected = makeBatch(
      descriptor,
      [descriptor.envelope.batchId],
      [
        {
          table: "accounts",
          key: ["authorization-probe"],
          rows: [
            {
              id: "authorization-probe",
              name: descriptor.challenge,
              institution: "Android verified",
              kind: "bank",
              tracking_start: null,
              tracking_end: null,
              holds_cash: 1,
            },
          ],
        },
      ],
    );
    if (canonical(reply) !== canonical(expected))
      throw new Error("Android reply did not match the desktop challenge");
    console.log(
      "PASS: desktop and Android accessed the same app-created Drive folder with drive.file, and native/Node AES-GCM interoperated.",
    );
    writeFileSync(
      resolve(directory, "verification.json"),
      JSON.stringify(
        {
          datasetId: descriptor.datasetId,
          generationId: descriptor.generationId,
          folderId: descriptor.folderId,
          challengeId: descriptor.challengeId,
          replyId: descriptor.replyId,
          at: new Date().toISOString(),
          scope: "drive.file",
          crossClient: true,
          nodeNativeEncryption: true,
          desktopRefresh: true,
        },
        null,
        2,
      ) + "\n",
      { mode: 0o600 },
    );
    console.log(
      "Evidence: .drive/verification.json. Tokens were not saved. Test revocation/cancellation before financial integration.",
    );
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
