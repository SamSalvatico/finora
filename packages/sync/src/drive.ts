import { canonical, MAX_BYTES } from "./protocol.ts";
import { isTemporaryStatus, syncFetch, TemporarySyncError } from "./network.ts";
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
export const MAX_FOLDER_FILES = 10_000;
export type DriveFile = {
  id: string;
  name: string;
  parents: string[];
  mimeType?: string;
  size?: string;
  trashed?: boolean;
  version?: string;
  md5Checksum?: string;
  appProperties?: Record<string, string>;
};
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
const root = "https://www.googleapis.com/drive/v3/";
const identifier = (id: string) => {
  if (!/^[a-zA-Z0-9_-]{1,200}$/.test(id))
    throw new Error("Drive: invalid file identity");
  return id;
};
export function createDrive(
  getToken: () => Promise<string>,
  fetcher: Fetch = fetch,
) {
  async function request(
    path: string,
    init: RequestInit = {},
    conflict = false,
  ) {
    const token = await getToken();
    if (!token) throw new Error("Drive authorization is required");
    const controller = new AbortController(),
      timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const headers = new Headers(init.headers);
      headers.set("Authorization", "Bearer " + token);
      const response = await syncFetch(
        fetcher,
        path.startsWith("https://") ? path : root + path,
        { ...init, headers, signal: controller.signal },
      );
      const forbidden = response.status === 403;
      const authorizationError = () => new Error("Drive authorization failed. Sign in and grant Drive access again.");
      if (response.status === 401) throw authorizationError();
      if (response.status === 409 && conflict)
        return { conflict: true, text: "" };
      if (isTemporaryStatus(response.status))
        throw new TemporarySyncError(`Drive request failed (HTTP ${response.status}). Pending changes were retained.`);
      if (!response.ok && !forbidden)
        throw Object.assign(
          new Error(
            `Drive request failed (HTTP ${response.status}); retry without discarding local changes`,
          ),
          { status: response.status },
        );
      const limit = forbidden ? 16_384 : 2 * MAX_BYTES + 10000;
      if (Number(response.headers.get("Content-Length")) > limit)
        throw new Error("Drive content is too large");
      if (forbidden && !response.body?.getReader) throw authorizationError();
      if (!response.body?.getReader)
        throw new Error(
          "Drive requires streaming responses. Use the native verification build.",
        );
      const reader = response.body.getReader(),
        chunks: Uint8Array[] = [],
        decoder = new TextDecoder("utf-8", { fatal: true });
      let length = 0,
        text = "";
      try {
        while (true) {
          const { done, value } = await reader.read().catch((error) => {
            throw new TemporarySyncError("The Drive download was interrupted. Pending changes were retained.", { cause: error });
          });
          if (done) break;
          length += value.byteLength;
          if (length > limit) {
            await reader.cancel();
            throw new Error("Drive content is too large");
          }
          chunks.push(value);
        }
      } finally {
        reader.releaseLock();
      }
      for (const chunk of chunks)
        text += decoder.decode(chunk, { stream: true });
      text += decoder.decode();
      if (forbidden) {
        let errors: unknown;
        try { errors = JSON.parse(text)?.error?.errors; } catch { throw authorizationError(); }
        if (Array.isArray(errors) && errors.some((item) =>
          item?.reason === "rateLimitExceeded" || item?.reason === "userRateLimitExceeded"))
          throw new TemporarySyncError("Google Drive is limiting requests. Pending changes were retained.");
        throw authorizationError();
      }
      return { conflict: false, text };
    } catch (error) {
      if (controller.signal.aborted)
        throw new TemporarySyncError("Drive request timed out; retry the same operation");
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
  const json = async (path: string, init?: RequestInit) =>
    JSON.parse((await request(path, init)).text);
  async function metadata(id: string): Promise<DriveFile> {
    const value = await json(
      `files/${identifier(id)}?fields=id,name,parents,mimeType,size,trashed,appProperties`,
    );
    if (
      value.id !== id ||
      typeof value.name !== "string" ||
      !Array.isArray(value.parents) ||
      value.parents.some((p: unknown) => typeof p !== "string")
    )
      throw new Error("Drive: malformed file metadata");
    return value;
  }
  async function read(id: string): Promise<string> {
    return (await request(`files/${identifier(id)}?alt=media`)).text;
  }
  async function readOptional(id: string): Promise<string | null> {
    try {
      return await read(id);
    } catch (error) {
      if (error instanceof Error && "status" in error && error.status === 404)
        return null;
      throw error;
    }
  }
  async function allocateId(): Promise<string> {
    const value = await json(
      "files/generateIds?count=1&space=drive&type=files",
    );
    if (
      !Array.isArray(value.ids) ||
      value.ids.length !== 1 ||
      typeof value.ids[0] !== "string"
    )
      throw new Error("Drive: no generated file ID");
    return identifier(value.ids[0]);
  }
  async function accountId(): Promise<string> {
    const value = await json("about?fields=user(permissionId)");
    const id = value?.user?.permissionId;
    if (typeof id !== "string" || !id.trim() || id.length > 200)
      throw new Error("Drive: invalid account identity");
    return id;
  }
  async function findFolders(): Promise<DriveFile[]> {
    const folders = new Map<string, DriveFile>(),
      seen = new Set<string>();
    let token = "";
    for (let page = 0; page < 100; page++) {
      const params = new URLSearchParams({
        q: "trashed = false and mimeType = 'application/vnd.google-apps.folder' and (name = 'Financial Life' or appProperties has { key='financialLifeSync' and value='1' })",
        spaces: "drive",
        pageSize: "1000",
        fields:
          "files(id,name,parents,mimeType,trashed,appProperties),nextPageToken,incompleteSearch",
      });
      if (token) params.set("pageToken", token);
      const value = await json("files?" + params);
      if (value.incompleteSearch)
        throw new Error(
          "Drive listing is incomplete; local data remains unchanged",
        );
      if (!Array.isArray(value.files))
        throw new Error("Drive: invalid folder discovery listing");
      for (const file of value.files) {
        if (
          !file ||
          typeof file.id !== "string" ||
          typeof file.name !== "string" ||
          file.mimeType !== "application/vnd.google-apps.folder" ||
          file.trashed ||
          !Array.isArray(file.parents) ||
          file.parents.some((parent: unknown) => typeof parent !== "string") ||
          (file.appProperties !== undefined &&
            (!file.appProperties ||
              typeof file.appProperties !== "object" ||
              Array.isArray(file.appProperties) ||
              Object.values(file.appProperties).some(
                (item) => typeof item !== "string",
              ))) ||
          (file.name !== "Financial Life" &&
            file.appProperties?.financialLifeSync !== "1")
        )
          throw new Error("Drive: invalid folder discovery listing");
        identifier(file.id);
        const old = folders.get(file.id);
        if (old && canonical(old) !== canonical(file))
          throw new Error("Drive: conflicting folder discovery listing");
        folders.set(file.id, file);
        if (folders.size > 100)
          throw new Error(
            "Drive: too many sync folders; local data remains unchanged",
          );
      }
      if (value.nextPageToken === undefined || value.nextPageToken === "")
        return [...folders.values()];
      if (
        typeof value.nextPageToken !== "string" ||
        seen.has(value.nextPageToken)
      )
        throw new Error("Drive: repeated or invalid listing page token");
      seen.add(value.nextPageToken);
      token = value.nextPageToken;
    }
    throw new Error("Drive: too many listing pages");
  }
  async function list(folderId: string): Promise<DriveFile[]> {
    identifier(folderId);
    const files: DriveFile[] = [],
      seen = new Set<string>();
    let token = "";
    for (let page = 0; page < 10000; page++) {
      const params = new URLSearchParams({
        q: `'${folderId}' in parents and trashed = false`,
        spaces: "drive",
        pageSize: "1000",
        fields:
          "files(id,name,parents,mimeType,size,version,md5Checksum),nextPageToken,incompleteSearch",
      });
      if (token) params.set("pageToken", token);
      const value = await json("files?" + params);
      if (value.incompleteSearch)
        throw new Error(
          "Drive listing is incomplete; local data remains unchanged",
        );
      if (!Array.isArray(value.files)) throw new Error("Drive: invalid folder listing");
      if (files.length + value.files.length > MAX_FOLDER_FILES)
        throw new Error("Drive: too many files in the sync folder; local data remains unchanged");
      if (
        value.files.some(
          (f: any) =>
            !f ||
            typeof f.id !== "string" ||
            typeof f.name !== "string" ||
            (f.version !== undefined &&
              (typeof f.version !== "string" ||
                !/^\d{1,64}$/.test(f.version))) ||
            (f.md5Checksum !== undefined &&
              (typeof f.md5Checksum !== "string" ||
                !/^[a-f0-9]{32}$/i.test(f.md5Checksum))) ||
            !Array.isArray(f.parents) ||
            !f.parents.includes(folderId),
        )
      )
        throw new Error("Drive: invalid folder listing");
      files.push(...value.files);
      if (value.nextPageToken === undefined || value.nextPageToken === "")
        return files;
      if (
        typeof value.nextPageToken !== "string" ||
        seen.has(value.nextPageToken)
      )
        throw new Error("Drive: repeated or invalid listing page token");
      seen.add(value.nextPageToken);
      token = value.nextPageToken;
    }
    throw new Error("Drive: too many listing pages");
  }
  async function createFolder(id: string, name: string, datasetId?: string) {
    identifier(id);
    if (
      datasetId !== undefined &&
      (!datasetId.trim() || datasetId.length > 200)
    )
      throw new Error("Drive: invalid dataset identity");
    const response = await request(
      "files?fields=id",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          name,
          mimeType: "application/vnd.google-apps.folder",
          ...(datasetId === undefined
            ? {}
            : {
                appProperties: {
                  financialLifeSync: "1",
                  financialLifeDataset: datasetId,
                },
              }),
        }),
      },
      true,
    );
    if (response.conflict) {
      const old = await metadata(id);
      if (old.trashed) throw new Error("Drive: retry folder is trashed");
      if (
        old.name !== name ||
        old.mimeType !== "application/vnd.google-apps.folder" ||
        (datasetId !== undefined &&
          (old.appProperties?.financialLifeSync !== undefined ||
            old.appProperties?.financialLifeDataset !== undefined) &&
          (old.appProperties?.financialLifeSync !== "1" ||
            old.appProperties?.financialLifeDataset !== datasetId))
      )
        throw new Error("Drive: immutable folder identity mismatch");
    } else if (JSON.parse(response.text).id !== id)
      throw new Error("Drive: created folder identity mismatch");
  }
  async function createImmutable(
    id: string,
    folderId: string,
    name: string,
    content: string,
  ) {
    identifier(id);
    identifier(folderId);
    if (content.length > 2 * MAX_BYTES + 10000)
      throw new Error("Drive content is too large");
    if (!name || name.length > 255) throw new Error("Drive: invalid file name");
    // The boundary cannot occur in the content. Retries reuse the same allocated Drive ID and bytes.
    let boundary = "financial-life-batch";
    while (content.includes(boundary)) boundary += "x";
    const meta = JSON.stringify({
      id,
      name,
      parents: [folderId],
      mimeType: "application/octet-stream",
    });
    const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n${content}\r\n--${boundary}--`;
    const response = await request(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
      {
        method: "POST",
        headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
        body,
      },
      true,
    );
    if (response.conflict) {
      const old = await metadata(id);
      if (old.trashed) throw new Error("Drive: immutable file is trashed");
      if (!old.parents.includes(folderId))
        throw new Error("Drive: immutable file belongs to another folder");
      if (
        old.name !== name ||
        old.mimeType !== "application/octet-stream" ||
        (await read(id)) !== content
      )
        throw new Error("Drive: immutable retry content differs");
    } else if (JSON.parse(response.text).id !== id)
      throw new Error("Drive: created file identity mismatch");
  }
  return {
    allocateId,
    accountId,
    findFolders,
    list,
    read,
    readOptional,
    metadata,
    createFolder,
    createImmutable,
  };
}
