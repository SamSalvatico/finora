import { freezeEnvelope } from "@financial-life/sync/pending";
import type { EnvelopeStore } from "@financial-life/sync/pending";
import { unseal } from "@financial-life/sync/crypto";
import type { CryptoAdapter, Envelope } from "@financial-life/sync/crypto";
import { canonical } from "@financial-life/sync/protocol";
import type { Batch } from "@financial-life/sync/protocol";

interface ReplyStore extends EnvelopeStore {
  quarantine(id: string): Promise<void>;
  needsRecovery(id: string): boolean;
}

/** The subset of the native File API needed to retain immutable reply bytes. */
interface PendingFile<F> {
  readonly exists: boolean;
  text(): Promise<string>;
  create(options: { overwrite: boolean }): void;
  write(value: string): Promise<void>;
  move(destination: F): Promise<void>;
  delete(): void;
}

export function fileEnvelopeStore<F extends PendingFile<F>>(
  file: (name: string) => F,
): ReplyStore {
  return {
    read: async (id) => {
      const saved = file("drive-probe-" + id + ".json");
      return saved.exists ? await saved.text() : null;
    },
    writeOnce: async (id, value) => {
      const destination = file("drive-probe-" + id + ".json");
      if (destination.exists) return;
      const temporary = file("drive-probe-" + id + "-pending.json");
      temporary.create({ overwrite: true });
      await temporary.write(value);
      if (destination.exists) {
        temporary.delete();
        return;
      }
      await temporary.move(destination);
    },
    quarantine: async (id) => {
      const saved = file("drive-probe-" + id + ".json");
      if (saved.exists)
        await saved.move(file("drive-probe-" + id + "-unreadable.json"));
    },
    needsRecovery: (id) =>
      !file("drive-probe-" + id + ".json").exists &&
      file("drive-probe-" + id + "-unreadable.json").exists,
  };
}

/** Only malformed legacy probe files are recoverable; ordinary integrity checks remain strict. */
export async function freezeProbeReply(
  crypto: CryptoAdapter,
  key: Uint8Array,
  batch: Batch,
  store: ReplyStore,
  readRemote: () => Promise<string | null>,
): Promise<Envelope> {
  const cached = await store.read(batch.id);
  let malformed = false;
  if (cached !== null) {
    try {
      JSON.parse(cached);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      malformed = true;
    }
  }
  if (malformed || (cached === null && store.needsRecovery(batch.id))) {
    const remote = await readRemote();
    if (remote !== null) {
      const envelope = JSON.parse(remote),
        opened = await unseal(crypto, key, envelope, batch);
      if (
        canonical(opened) !== canonical(batch) ||
        canonical(envelope) !== remote
      )
        throw new Error("Remote probe reply differs; preserved the local file");
    }
    if (cached !== null) await store.quarantine(batch.id);
    if (remote !== null) await store.writeOnce(batch.id, remote);
  }
  return freezeEnvelope(crypto, key, batch, store);
}
