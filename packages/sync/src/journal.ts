import type { Database } from "@financial-life/data/database";
import { recordSchema } from "./schema.ts";
import type { Table } from "./protocol.ts";

const quoted = (name: string) => '"' + name.replaceAll('"', '""') + '"';
const literal = (value: string) => "'" + value.replaceAll("'", "''") + "'";

/** Capture complete post-images, including changes made by financial triggers. */
export function installJournal(db: Database) {
  for (const table of Object.keys(recordSchema) as Table[]) {
    const schema = recordSchema[table],
      target = quoted(table);
    const capture = (ref: "OLD" | "NEW") => {
      const key = `json_array(${schema.keys.map((k) => ref + "." + quoted(k)).join(",")})`;
      const where = schema.keys
        .map((k) => "r." + quoted(k) + " IS " + ref + "." + quoted(k))
        .join(" AND ");
      const row = `json_object(${schema.columns.flatMap((k) => [literal(k), "r." + quoted(k)]).join(",")})`;
      const rows = `(SELECT CASE WHEN count(*)=0 THEN NULL ELSE json_group_array(json(row_json)) END FROM (SELECT ${row} AS row_json FROM ${target} r WHERE ${where} ORDER BY ${schema.columns.map((k) => "r." + quoted(k)).join(",")}))`;
      return `SELECT json_array(${literal(table)},${key}),json_object('table',${literal(table)},'key',${key},'rows',json(${rows})) WHERE (SELECT enrolled=1 AND suppress=0 FROM sync_state WHERE singleton=1)`;
    };
    for (const operation of ["INSERT", "UPDATE", "DELETE"]) {
      const name = "sync_guard_" + table + "_" + operation.toLowerCase();
      db.exec(`CREATE TRIGGER IF NOT EXISTS ${quoted(name)} BEFORE ${operation} ON ${target}
        WHEN (SELECT blocked=1 AND suppress=0 FROM sync_state WHERE singleton=1)
        BEGIN SELECT RAISE(ABORT,'Financial data is read-only until sync conflicts are resolved'); END;`);
    }
    db.exec(`CREATE TRIGGER IF NOT EXISTS ${quoted("sync_capture_" + table + "_insert")} AFTER INSERT ON ${target}
      BEGIN INSERT INTO sync_journal(record_key,change_json) ${capture("NEW")}; END;`);
    db.exec(`CREATE TRIGGER IF NOT EXISTS ${quoted("sync_capture_" + table + "_delete")} AFTER DELETE ON ${target}
      BEGIN INSERT INTO sync_journal(record_key,change_json) ${capture("OLD")}; END;`);
    const changed = schema.keys
      .map((k) => "OLD." + quoted(k) + " IS NOT NEW." + quoted(k))
      .join(" OR ");
    const rowChanged = schema.columns
      .map((k) => "OLD." + quoted(k) + " IS NOT NEW." + quoted(k))
      .join(" OR ");
    db.exec(`CREATE TRIGGER IF NOT EXISTS ${quoted("sync_capture_" + table + "_update")} AFTER UPDATE ON ${target}
      WHEN ${rowChanged}
      BEGIN
        INSERT INTO sync_journal(record_key,change_json) ${capture("OLD")} AND (${changed});
        INSERT INTO sync_journal(record_key,change_json) ${capture("NEW")};
      END;`);
  }
}
