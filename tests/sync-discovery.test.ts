import { test } from "node:test";
import assert from "node:assert/strict";
import { discoverDataset } from "../packages/sync/src/discovery.ts";
import type { DriveFile } from "../packages/sync/src/drive.ts";

const hash = "a".repeat(64);
const folder = (id = "folder", datasetId?: string): DriveFile => ({
  id, name: "Financial Life", parents: ["root"], mimeType: "application/vnd.google-apps.folder",
  ...(datasetId === undefined ? {} : { appProperties: { financialLifeSync: "1", financialLifeDataset: datasetId } }),
});
const file = (id = "generation", name = `generation-${hash}.flsync`): DriveFile => ({ id, name, parents: ["folder"] });
const envelope = (datasetId = "legacy-dataset") => JSON.stringify({
  version: 1, algorithm: "AES-256-GCM", kind: "generation", datasetId,
  generationId: "generation-id", id: hash, nonce: "00".repeat(12), ciphertext: "ff".repeat(16),
});
function drive(folders: DriveFile[], files: DriveFile[] = [], read = async (_id: string) => envelope()) {
  return { findFolders: async () => folders, list: async (_id: string) => files, read };
}

test("discovery returns absence only after a successful complete folder query", async () => {
  assert.equal(await discoverDataset(drive([]), "web-client"), null);
  await assert.rejects(() => discoverDataset({ ...drive([]), findFolders: async () => { throw new Error("incomplete"); } }, "web-client"), /incomplete/);
});

test("legacy discovery obtains the dataset hint from generation headers without reading financial payloads", async () => {
  const reads: string[] = [];
  const connection = await discoverDataset(drive([folder()], [file(), file("batch", `batch-${hash}.flsync`), file("publication", `publication-${hash}.flsync`)], async (id) => {
    reads.push(id);
    assert.equal(id, "generation");
    return envelope();
  }), "web-client");
  assert.deepEqual(connection, { version: 1, datasetId: "legacy-dataset", folderId: "folder", webClientId: "web-client" });
  assert.deepEqual(reads, ["generation"]);
});

test("a renamed marked reservation is discoverable before its first generation exists", async () => {
  const marked = { ...folder("folder", "reserved-dataset"), name: "Renamed by owner" };
  assert.deepEqual(await discoverDataset(drive([marked]), "web-client"), { version: 1, datasetId: "reserved-dataset", folderId: "folder", webClientId: "web-client" });
});

test("ambiguous, empty legacy, unrecognized and inconsistent folders stop discovery", async () => {
  for (const [folders, files, read] of [
    [[folder(), folder("second", "dataset")], [file()], async () => envelope()],
    [[folder()], [], async () => envelope()],
    [[folder()], [file("unknown", "notes.txt")], async () => envelope()],
    [[folder("folder", "marker-dataset")], [file()], async () => envelope()],
    [[folder()], [file(), file("other")], async (id: string) => envelope(id)],
    [[folder("folder", "")], [], async () => envelope()],
    [[{ ...folder(), id: "invalid/id" }], [], async () => envelope()],
    [[folder()], [{ ...file(), parents: ["other"] }], async () => envelope()],
    [[folder()], [file("invalid/id")], async () => envelope()],
  ] as [DriveFile[], DriveFile[], (id: string) => Promise<string>][] ) {
    await assert.rejects(() => discoverDataset(drive([...folders], [...files], read), "web-client"));
  }
});

test("generation discovery rejects malformed envelope headers and mixed dataset identities", async () => {
  for (const value of ["null", "{}", "invalid-json", JSON.stringify({ ...JSON.parse(envelope()), id: "b".repeat(64) }), JSON.stringify({ ...JSON.parse(envelope()), datasetId: "" }), JSON.stringify({ ...JSON.parse(envelope()), kind: "publication" })]) {
    await assert.rejects(() => discoverDataset(drive([folder()], [file()], async () => value), "web-client"));
  }
});

test("duplicate identical listing entries are harmless but conflicting identities stop discovery", async () => {
  assert.equal((await discoverDataset(drive([folder(), folder()], [file(), file()]), "web-client"))?.datasetId, "legacy-dataset");
  await assert.rejects(() => discoverDataset(drive([folder(), { ...folder(), name: "Other" }], [file()]), "web-client"));
  await assert.rejects(() => discoverDataset(drive([folder()], [file(), file("generation", `publication-${hash}.flsync`)]), "web-client"));
});

test("discovery bounds folder counts, file counts and generation download bytes", async () => {
  await assert.rejects(() => discoverDataset(drive(Array.from({ length: 101 }, (_, n) => folder(`folder${n}`, "dataset"))), "web-client"));
  await assert.rejects(() => discoverDataset(drive([folder()], Array.from({ length: 10001 }, (_, n) => file(`file${n}`))), "web-client"));
  await assert.rejects(() => discoverDataset(drive([folder()], [{ ...file(), size: "999999999" }], async () => { assert.fail("oversized metadata must stop the read"); }), "web-client"));
  await assert.rejects(() => discoverDataset(drive([folder()], [file()], async () => "x".repeat(5 * 1024 * 1024)), "web-client"), /size|large/);
});

test("large valid generation envelopes remain discoverable within the download bound", async () => {
  const wire = JSON.stringify({ ...JSON.parse(envelope()), ciphertext: "ff".repeat(1024 * 1024) });
  assert.equal((await discoverDataset(drive([folder()], [file()], async () => wire), "web-client"))?.datasetId, "legacy-dataset");
});
