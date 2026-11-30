import { writeFileSync } from "node:fs";
import { makeBatch } from "../packages/sync/src/protocol.ts";
import { seal, formatRecoverySecret } from "../packages/sync/src/crypto.ts";
import { nodeCrypto } from "../packages/sync/src/node-crypto.ts";
const key = new Uint8Array(32).fill(7),
  batch = makeBatch(
    { datasetId: "native-crypto-check", generationId: "fictional-generation" },
    [],
    [
      {
        table: "accounts",
        key: ["test"],
        rows: [
          {
            id: "test",
            name: "Fictional check € 中文",
            institution: "No financial data",
            kind: "bank",
            tracking_start: null,
            tracking_end: null,
            holds_cash: 1,
          },
        ],
      },
    ],
  );
writeFileSync(
  new URL("../apps/mobile/src/drive-crypto-fixture.json", import.meta.url),
  JSON.stringify(
    {
      secret: formatRecoverySecret(key),
      batch,
      envelope: await seal(nodeCrypto, key, batch),
    },
    null,
    2,
  ) + "\n",
);
