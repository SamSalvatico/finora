import {
  AESEncryptionKey,
  AESSealedData,
  aesEncryptAsync,
  aesDecryptAsync,
  getRandomBytesAsync,
} from "expo-crypto";
import type { CryptoAdapter } from "@financial-life/sync/crypto";
export const nativeCrypto: CryptoAdapter = {
  // Async native randomness never uses the debugger's Math.random fallback.
  randomBytes: getRandomBytesAsync,
  encrypt: async (key, nonce, plaintext, aad) => {
    const nativeKey = await AESEncryptionKey.import(key);
    const sealed = await aesEncryptAsync(plaintext, nativeKey, {
      nonce: { bytes: nonce },
      tagLength: 16,
      additionalData: aad,
    });
    return (await sealed.ciphertext({
      encoding: "bytes",
      includeTag: true,
    })) as Uint8Array;
  },
  decrypt: async (key, nonce, ciphertext, aad) =>
    aesDecryptAsync(
      AESSealedData.fromParts(nonce, ciphertext, 16),
      await AESEncryptionKey.import(key),
      { additionalData: aad, output: "bytes" },
    ),
};
