import Database from "better-sqlite3";
import { closeSync, constants, fchmodSync, fstatSync, mkdirSync, openSync, realpathSync } from "node:fs";
import { dirname } from "node:path";

import { migrate } from "../migrate.ts";
export { migrate } from "../migrate.ts";

function secureFile(path: string, create: boolean) {
  try {
    const flags = constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK;
    const fd = openSync(path, create ? flags | constants.O_CREAT : flags, 0o600);
    try {
      const stat = fstatSync(fd);
      if (!stat.isFile() || stat.nlink !== 1 || (process.getuid && stat.uid !== process.getuid()))
        throw new Error("Expected a regular file owned by the current user with one link");
      if ((stat.mode & 0o7777) !== 0o600) fchmodSync(fd, 0o600);
      if (process.getuid && (fstatSync(fd).mode & 0o7777) !== 0o600)
        throw new Error("The file mode did not change to 0600");
    } finally { closeSync(fd); }
  } catch (error) {
    if (!create && (error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw new Error(`Could not secure SQLite file ${path}. Check that your account owns the file and can set mode 0600.`, { cause: error });
  }
}

export function openDatabase(path: string): Database.Database {
  if (path !== ":memory:") {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    try { path = realpathSync(path); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    secureFile(path, true);
    for (const suffix of ["-journal", "-wal", "-shm"]) secureFile(path + suffix, false);
  }
  const db = new Database(path);
  try {
    db.pragma("foreign_keys = ON");
    migrate(db);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
