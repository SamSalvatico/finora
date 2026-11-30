import { spawn } from "node:child_process";
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const repositoryRoot = fileURLToPath(new URL('../', import.meta.url));
const webRequire = createRequire(new URL('../apps/web/package.json', import.meta.url));
const vite = fileURLToPath(new URL('./bin/vite.js', pathToFileURL(webRequire.resolve('vite/package.json'))));
const children = [
  spawn(process.execPath, ["--watch", "apps/api/src/index.ts"], {
    cwd: repositoryRoot,
    stdio: "inherit",
    env: { ...process.env, FINANCIAL_LIFE_DEV: "1" },
  }),
  spawn(process.execPath, [vite], {
    cwd: fileURLToPath(new URL('../apps/web/', import.meta.url)),
    stdio: "inherit",
  }),
];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill("SIGTERM");
  process.exitCode = code;
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop());
for (const child of children) {
  child.on("error", () => stop(1));
  child.on("exit", (code) => stop(code ?? 1));
}
