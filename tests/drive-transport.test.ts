import { test } from "node:test";
import assert from "node:assert/strict";
import { createDrive } from "../packages/sync/src/drive.ts";
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
test("optional reply read treats only HTTP404 as absent", async () => {
  for (const status of [200, 404, 401, 500]) {
    const drive = createDrive(
      async () => "test-token",
      async () => new Response("test-reply", { status }),
    );
    if (status === 200)
      assert.equal(await drive.readOptional("reply"), "test-reply");
    else if (status === 404)
      assert.equal(await drive.readOptional("reply"), null);
    else await assert.rejects(() => drive.readOptional("reply"));
  }
});
test("Drive listing follows empty next pages and rejects partial or cyclic listings", async () => {
  let calls = 0;
  const drive = createDrive(
    async () => "test-token",
    async () =>
      ++calls === 1
        ? json({ files: [], nextPageToken: "next" })
        : json({
            files: [
              { id: "a", name: "batch", parents: ["folder"], size: "10" },
            ],
          }),
  );
  assert.equal((await drive.list("folder")).length, 1);
  assert.equal(calls, 2);
  await assert.rejects(
    () =>
      createDrive(
        async () => "t",
        async () => json({ files: [], incompleteSearch: true }),
      ).list("folder"),
    /incomplete/,
  );
  await assert.rejects(
    () =>
      createDrive(
        async () => "t",
        async () => json({ files: [], nextPageToken: "same" }),
      ).list("folder"),
    /repeated/,
  );
});
test("immutable upload retries only identical generated-ID content in the expected folder", async () => {
  let posts = 0;
  const drive = createDrive(
    async () => "token",
    async (url, init) => {
      if (init?.method === "POST") {
        posts++;
        return json({}, 409);
      }
      if (String(url).includes("alt=media"))
        return new Response("encrypted bytes");
      return json({
        id: "fixed-id",
        name: "batch",
        parents: ["folder"],
        mimeType: "application/octet-stream",
        size: "15",
      });
    },
  );
  await drive.createImmutable("fixed-id", "folder", "batch", "encrypted bytes");
  assert.equal(posts, 1);
  await assert.rejects(
    () =>
      drive.createImmutable("fixed-id", "folder", "batch", "different bytes"),
    /immutable/,
  );
  await assert.rejects(
    () =>
      drive.createImmutable(
        "fixed-id",
        "other-folder",
        "batch",
        "encrypted bytes",
      ),
    /folder/,
  );
});
test("Drive refuses malformed metadata, authorization errors and oversized downloads", async () => {
  await assert.rejects(
    () =>
      createDrive(
        async () => "t",
        async () => json({}, 401),
      ).list("folder"),
    /authorization/,
  );
  await assert.rejects(
    () =>
      createDrive(
        async () => "t",
        async () =>
          json({
            files: [{ id: "outside", name: "batch", parents: ["elsewhere"] }],
          }),
      ).list("folder"),
    /folder/,
  );
  await assert.rejects(
    () =>
      createDrive(
        async () => "t",
        async () =>
          new Response("x", { headers: { "Content-Length": "999999999" } }),
      ).read("file"),
    /large/,
  );
});
test("Drive generated IDs are checked before use and bearer tokens stay out of URLs", async () => {
  const urls: string[] = [];
  const drive = createDrive(
    async () => "private-test-token",
    async (url, init) => {
      urls.push(String(url));
      assert.equal(
        new Headers(init?.headers).get("Authorization"),
        "Bearer private-test-token",
      );
      return json({ ids: ["allocated-file"] });
    },
  );
  assert.equal(await drive.allocateId(), "allocated-file");
  assert.ok(urls.every((url) => !url.includes("private-test-token")));
});

test("a matching but trashed immutable file cannot satisfy an upload retry", async () => {
  const drive = createDrive(
    async () => "token",
    async (url, init) =>
      init?.method === "POST"
        ? json({}, 409)
        : String(url).includes("alt=media")
          ? new Response("same")
          : json({
              id: "id",
              name: "batch",
              parents: ["folder"],
              mimeType: "application/octet-stream",
              trashed: true,
            }),
  );
  await assert.rejects(
    () => drive.createImmutable("id", "folder", "batch", "same"),
    /trashed/,
  );
});

test("responses without Content-Length are bounded while streaming before the full body is buffered", async () => {
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      controller.enqueue(new Uint8Array(1024 * 1024));
    },
    cancel() {
      cancelled = true;
    },
  });
  await assert.rejects(
    () =>
      createDrive(
        async () => "t",
        async () => new Response(stream),
      ).read("file"),
    /large/,
  );
  assert.equal(cancelled, true);
});
