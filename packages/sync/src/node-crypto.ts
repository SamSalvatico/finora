import { webcrypto, randomBytes } from "node:crypto";
import type { CryptoAdapter } from "./crypto.ts";
const bytes = (value: Uint8Array) => new Uint8Array(value).buffer;
async function key(value: Uint8Array) {
  if (value.length !== 32) throw new Error("Sync: AES256 key required");
  return webcrypto.subtle.importKey("raw", bytes(value), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}
export const nodeCrypto: CryptoAdapter = {
  randomBytes: async (length) => new Uint8Array(randomBytes(length)),
  encrypt: async (k, nonce, plaintext, aad) =>
    new Uint8Array(
      await webcrypto.subtle.encrypt(
        {
          name: "AES-GCM",
          iv: bytes(nonce),
          additionalData: bytes(aad),
          tagLength: 128,
        },
        await key(k),
        bytes(plaintext),
      ),
    ),
  decrypt: async (k, nonce, ciphertext, aad) =>
    new Uint8Array(
      await webcrypto.subtle.decrypt(
        {
          name: "AES-GCM",
          iv: bytes(nonce),
          additionalData: bytes(aad),
          tagLength: 128,
        },
        await key(k),
        bytes(ciphertext),
      ),
    ),
};
