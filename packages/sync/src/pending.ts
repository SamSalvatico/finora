import { seal, unseal } from "./crypto.ts";
import type { CryptoAdapter, Envelope } from "./crypto.ts";
import type { Batch } from "./protocol.ts";
import { canonical } from "./protocol.ts";
export interface EnvelopeStore {
  read(id: string): Promise<string | null>;
  writeOnce(id: string, value: string): Promise<void>;
}
/** The store commits a complete file by same-directory rename before any upload can start. */
export async function freezeEnvelope(
  crypto: CryptoAdapter,
  key: Uint8Array,
  batch: Batch,
  store: EnvelopeStore,
): Promise<Envelope> {
  let value = await store.read(batch.id);
  if (value === null) {
    await store.writeOnce(batch.id, canonical(await seal(crypto, key, batch)));
    value = await store.read(batch.id);
  }
  if (value === null)
    throw new Error("Pending encrypted reply was not retained");
  const envelope = JSON.parse(value);
  const opened = await unseal(crypto, key, envelope, batch);
  if (canonical(opened) !== canonical(batch))
    throw new Error("Pending reply identity differs");
  return envelope;
}
