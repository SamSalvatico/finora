import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";

const workspaces = ["apps/api", "packages/domain", "packages/data", "packages/sync"];
const json = path => JSON.parse(readFileSync(path, "utf8"));
const inside = (root, path) => {
  const value = relative(root, path);
  return value !== ".." && !value.startsWith("../") && !isAbsolute(value);
};

function oauthConfiguration(path) {
  let value;
  try { value = json(path); }
  catch { throw new Error("Invalid Google OAuth configuration. Select the distributor's desktop client JSON file."); }
  const client = v => typeof v === "string" && /^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(v);
  if (!value || !client(value.clientId) || !client(value.webClientId) || typeof value.clientSecret !== "string" || !value.clientSecret.trim()) {
    throw new Error("Invalid Google OAuth configuration. Desktop client ID, web client ID, and desktop client secret are required.");
  }
  return { clientId: value.clientId, webClientId: value.webClientId, clientSecret: value.clientSecret };
}

function dependencyDirectory(parent, name) {
  const require = createRequire(join(parent, "package.json"));
  for (const directory of require.resolve.paths(name) ?? []) {
    const candidate = join(directory, name);
    if (existsSync(join(candidate, "package.json"))) return realpathSync(candidate);
  }
  return null;
}

function validateLinks(directory, root = directory) {
  for (const name of readdirSync(directory)) {
    const path = join(directory, name), stat = lstatSync(path);
    if (stat.isSymbolicLink()) {
      if (!inside(root, realpathSync(path))) throw new Error("A packaged dependency link points outside the application.");
    } else if (stat.isDirectory()) validateLinks(path, root);
  }
}

/** Copy only runtime resources. Never copy a checkout's data, environment, or .drive directory. */
export async function copyApplication(sourceRoot, destinationRoot, { oauthConfigurationPath } = {}) {
  sourceRoot = realpathSync(sourceRoot);
  destinationRoot = resolve(destinationRoot);
  const parent = realpathSync(dirname(destinationRoot));
  const destination = join(parent, relative(dirname(destinationRoot), destinationRoot));
  if (inside(destination, sourceRoot) || ["apps", "packages", "scripts", "node_modules"].some(path => inside(join(sourceRoot, path), destination))) {
    throw new Error("The package destination must not replace application sources.");
  }
  const configuration = oauthConfigurationPath ? oauthConfiguration(oauthConfigurationPath) : null;
  // A fresh directory avoids stale resources and makes failures harmless to an existing app.
  mkdirSync(destination);
  const copy = (from, to) => {
    mkdirSync(dirname(to), { recursive: true });
    cpSync(from, to, { recursive: true, verbatimSymlinks: true, filter: path => path !== join(from, "node_modules") });
  };
  for (const path of ["package.json", "scripts/lib/drive-oauth.mjs", "dist/client"]) copy(join(sourceRoot, path), join(destination, path));
  for (const workspace of workspaces) {
    for (const path of ["package.json", "src"]) copy(join(sourceRoot, workspace, path), join(destination, workspace, path));
  }
  // SQL source assets are exported by the data package; runtime migrations are embedded in src.
  if (existsSync(join(sourceRoot, "packages/data/migrations"))) copy(join(sourceRoot, "packages/data/migrations"), join(destination, "packages/data/migrations"));

  const workspaceByName = new Map(workspaces.map(path => [json(join(sourceRoot, path, "package.json")).name, path]));
  const copied = new Map();
  let nextPackage = 0;
  function dependency(source) {
    source = realpathSync(source);
    if (copied.has(source)) return copied.get(source);
    const manifest = json(join(source, "package.json"));
    const workspace = workspaceByName.get(manifest.name);
    const target = workspace && source === realpathSync(join(sourceRoot, workspace))
      ? join(destination, workspace)
      : join(destination, "vendor", `${String(nextPackage++).padStart(3, "0")}-${manifest.name.replaceAll("/", "-")}`);
    copied.set(source, target);
    if (!existsSync(target)) copy(source, target);
    const names = new Set([...Object.keys(manifest.dependencies ?? {}), ...Object.keys(manifest.optionalDependencies ?? {}), ...Object.keys(manifest.peerDependencies ?? {})]);
    for (const name of [...names].sort()) {
      const local = workspaceByName.get(name);
      const resolved = local ? join(sourceRoot, local) : dependencyDirectory(source, name);
      if (!resolved) {
        if (name in (manifest.optionalDependencies ?? {}) || !(name in (manifest.dependencies ?? {}))) continue;
        throw new Error(`Missing production dependency: ${name}. Run pnpm install before packaging.`);
      }
      const required = dependency(resolved);
      const link = join(target, "node_modules", name);
      mkdirSync(dirname(link), { recursive: true });
      symlinkSync(relative(dirname(link), required), link, "dir");
    }
    return target;
  }
  for (const workspace of workspaces) dependency(join(sourceRoot, workspace));
  if (configuration) {
    const path = join(destination, ".drive/desktop-client.json");
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(configuration, null, 2) + "\n", { mode: 0o600 });
  }
  validateLinks(destination);
  return destination;
}
