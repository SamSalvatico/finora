import { spawn } from "node:child_process";
import { createHash } from "node:crypto";

type Result = { code: number; stdout: string };
type Run = (args: string[], input?: string) => Promise<Result>;
const systemRun: Run = (args, input) =>
  new Promise((resolve, reject) => {
    const child = spawn("/usr/bin/security", args, {
      stdio: ["pipe", "pipe", "ignore"],
    });
    let stdout = "",
      done = false;
    const fail = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      child.kill();
      reject(new Error("Could not access macOS Keychain"));
    };
    const timer = setTimeout(fail, 30000);
    child.on("error", fail);
    child.stdin.on("error", fail);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (data: string) => {
      stdout += data;
      if (stdout.length > 65536) fail();
    });
    child.on("close", (code) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ code: code ?? -1, stdout });
    });
    child.stdin.end(input);
  });

/** Values pass through a pipe to security's documented interactive mode, never argv or a shell. */
export function createKeychainStore({
  run = systemRun,
  platform = process.platform,
  namespace = "app.financiallife.sync",
}: { run?: Run; platform?: string; namespace?: string } = {}) {
  if (!/^[a-zA-Z0-9.-]{1,100}$/.test(namespace))
    throw new Error("Invalid keychain namespace");
  const service = (id: string) =>
    namespace + "." + createHash("sha256").update(id).digest("hex");
  function check() {
    if (platform !== "darwin")
      throw new Error("Desktop secure storage requires macOS Keychain");
  }
  async function get(id: string): Promise<string | null> {
    check();
    const result = await run([
      "find-generic-password",
      "-a",
      "financial-life",
      "-s",
      service(id),
      "-w",
    ]);
    if (result.code === 44) return null;
    if (result.code !== 0)
      throw new Error(
        "Could not read macOS Keychain. Unlock the login keychain and retry.",
      );
    const encoded = result.stdout.trim();
    if (
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
        encoded,
      ) ||
      !encoded
    )
      throw new Error(
        "Stored sync credential is invalid. Reconnect or restore the recovery secret.",
      );
    return Buffer.from(encoded, "base64").toString("utf8");
  }
  async function set(id: string, value: string) {
    check();
    if (!value || Buffer.byteLength(value) > 16000)
      throw new Error("Invalid secure-storage value");
    const encoded = Buffer.from(value, "utf8").toString("base64");
    const result = await run(
      ["-q", "-i", "-p", ""],
      `add-generic-password -U -a financial-life -s ${service(id)} -w ${encoded}\n`,
    );
    // Interactive security can exit successfully after a command fails. Verify the exact retained value.
    if (result.code !== 0 || (await get(id)) !== value)
      throw new Error(
        "macOS Keychain did not retain the sync credential. Unlock it and retry.",
      );
  }
  async function remove(id: string) {
    check();
    const result = await run([
      "delete-generic-password",
      "-a",
      "financial-life",
      "-s",
      service(id),
    ]);
    if (result.code !== 0 && result.code !== 44)
      throw new Error("Could not delete the unused macOS Keychain credential");
  }
  return { get, set, delete: remove };
}
