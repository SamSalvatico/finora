import type { createDrive, DriveFile } from "./drive.ts";
import { MAX_FOLDER_FILES } from "./drive.ts";
import type { Connection } from "./remote.ts";
import { canonical, exact, identity, MAX_BYTES, object } from "./protocol.ts";

const validId = (id: string) => /^[a-zA-Z0-9_-]{1,200}$/.test(id);
function unique(files: DriveFile[], limit: number): DriveFile[] {
  if (!Array.isArray(files) || files.length > limit)
    throw new Error(
      "Sync discovery exceeds the supported listing size; local data remains unchanged",
    );
  const entries = new Map<string, DriveFile>();
  for (const file of files) {
    if (
      !file ||
      typeof file.id !== "string" ||
      !validId(file.id) ||
      typeof file.name !== "string" ||
      !Array.isArray(file.parents) ||
      file.parents.some((parent) => typeof parent !== "string") ||
      file.trashed
    )
      throw new Error(
        "Sync discovery found invalid file metadata; local data remains unchanged",
      );
    const old = entries.get(file.id);
    if (old && canonical(old) !== canonical(file))
      throw new Error(
        "Sync discovery found conflicting file identities; local data remains unchanged",
      );
    entries.set(file.id, file);
  }
  return [...entries.values()];
}

// Discovery reads public hints. downloadSnapshot authenticates them before any local replacement.
export async function discoverDataset(
  drive: Pick<ReturnType<typeof createDrive>, "findFolders" | "list" | "read">,
  webClientId: string,
  pending?: Pick<Connection, "datasetId" | "folderId">,
): Promise<Connection | null> {
  const folders = unique(await drive.findFolders(), 100);
  if (!folders.length) return null;
  if (folders.length !== 1)
    throw new Error(
      "Google Drive contains multiple Financial Life datasets. Keep one dataset accessible to this app, then retry. Local data remains unchanged.",
    );
  const folder = folders[0]!;
  if (
    folder.mimeType !== "application/vnd.google-apps.folder" ||
    (folder.name !== "Financial Life" &&
      folder.appProperties?.financialLifeSync !== "1")
  )
    throw new Error(
      "Sync discovery found an invalid dataset folder; local data remains unchanged",
    );
  // A durable local enrollment can predate markers and stop before its first generation upload.
  let datasetId = pending?.folderId === folder.id ? pending.datasetId : undefined;
  if (folder.appProperties !== undefined) {
    const properties = object(folder.appProperties);
    if (Object.values(properties).some((value) => typeof value !== "string"))
      throw new Error(
        "Sync discovery found invalid folder properties; local data remains unchanged",
      );
    if (
      properties.financialLifeSync !== undefined ||
      properties.financialLifeDataset !== undefined
    ) {
      if (
        properties.financialLifeSync !== "1" ||
        typeof properties.financialLifeDataset !== "string" ||
        !properties.financialLifeDataset.trim() ||
        properties.financialLifeDataset.length > 200
      )
        throw new Error(
          "Sync discovery found an invalid dataset reservation; local data remains unchanged",
        );
      if (datasetId !== undefined && datasetId !== properties.financialLifeDataset)
        throw new Error("Sync discovery found inconsistent dataset identities; local data remains unchanged");
      datasetId = properties.financialLifeDataset;
    }
  }
  let bytes = 0;
  for (const file of unique(await drive.list(folder.id), MAX_FOLDER_FILES)) {
    const match = /^(batch|generation|publication)-([a-f0-9]{64})\.flsync$/.exec(
      file.name,
    );
    if (!file.parents.includes(folder.id) || !match)
      throw new Error(
        "Sync folder contains an unsupported file format; local data remains unchanged",
      );
    if (match[1] !== "generation") continue;
    const maxWireBytes = 2 * MAX_BYTES + 10000;
    if (
      file.size !== undefined &&
      (typeof file.size !== "string" ||
        !/^\d{1,20}$/.test(file.size) ||
        Number(file.size) > maxWireBytes)
    )
      throw new Error("Sync discovery generation size is too large or invalid");
    const wire = await drive.read(file.id),
      length = new TextEncoder().encode(wire).length;
    bytes += length;
    if (length > maxWireBytes || bytes > 16 * 1024 * 1024)
      throw new Error(
        "Sync discovery exceeds the supported download size; local data remains unchanged",
      );
    const header = object(JSON.parse(wire));
    exact(header, [
      "version",
      "algorithm",
      "kind",
      "datasetId",
      "generationId",
      "id",
      "nonce",
      "ciphertext",
    ]);
    identity(header as { datasetId: string; generationId: string });
    if (
      header.version !== 1 ||
      header.algorithm !== "AES-256-GCM" ||
      header.kind !== "generation" ||
      header.id !== match[2] ||
      !header.datasetId.trim() ||
      typeof header.nonce !== "string" ||
      !/^[a-f0-9]{24}$/.test(header.nonce) ||
      typeof header.ciphertext !== "string" ||
      header.ciphertext.length < 32 ||
      header.ciphertext.length > 2 * (MAX_BYTES + 16) ||
      !/^(?:[a-f0-9]{2})+$/.test(header.ciphertext)
    )
      throw new Error(
        "Sync discovery found an invalid generation header; local data remains unchanged",
      );
    if (datasetId !== undefined && datasetId !== header.datasetId)
      throw new Error(
        "Sync discovery found inconsistent dataset identities; local data remains unchanged",
      );
    datasetId = header.datasetId;
  }
  if (datasetId === undefined)
    throw new Error(
      "The Financial Life folder has no recognizable dataset. Restore its sync files or remove the empty folder, then retry. Local data remains unchanged.",
    );
  return { version: 1, datasetId, folderId: folder.id, webClientId };
}
