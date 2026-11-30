import { sha256 } from "@financial-life/data/portable/crypto";
import { formatRecoverySecret, parseRecoverySecret } from "./crypto.ts";
import type { KeyStore } from "./coordinator.ts";
export type SecureStorage = {
  get(id: string): Promise<string | null>;
  set(id: string, value: string): Promise<void>;
  delete(id: string): Promise<void>;
};
export function createSecureKeys(storage: SecureStorage): KeyStore {
  const id = (dataset: string) => "financial-life-sync-key-" + sha256(dataset);
  return {
    async getKey(dataset) {
      const value = await storage.get(id(dataset));
      return value === null ? null : parseRecoverySecret(value);
    },
    async setKey(dataset, key) {
      const value = formatRecoverySecret(key);
      await storage.set(id(dataset), value);
      if ((await storage.get(id(dataset))) !== value)
        throw new Error("Secure storage did not retain the recovery key");
    },
    deleteKey: (dataset) => storage.delete(id(dataset)),
  };
}
