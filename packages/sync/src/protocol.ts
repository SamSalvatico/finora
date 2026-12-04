import { parseDate } from "@financial-life/domain/input";
import { sha256 } from "@financial-life/data/portable/crypto";
import type { BackupRow } from "@financial-life/data/backups";
import { recordSchema } from "./schema.ts";
export type Table = keyof typeof recordSchema;
export type Identity = { datasetId: string; generationId: string };
export type Change = {
  table: Table;
  key: (string | number)[];
  rows: BackupRow[] | null;
};
export type Batch = Identity & {
  version: 1 | 2;
  author?: string;
  sequence?: number;
  id: string;
  parents: string[];
  changes: Change[];
};
export const MAX_BYTES = 2 * 1024 * 1024;
export function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  return (
    "{" +
    Object.keys(value)
      .sort()
      .map(
        (key) =>
          JSON.stringify(key) +
          ":" +
          canonical((value as Record<string, unknown>)[key]),
      )
      .join(",") +
    "}"
  );
}
export function object(value: unknown): Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Sync: expected an object");
  return value;
}
export function exact(value: Record<string, unknown>, keys: string[]) {
  if (
    Object.keys(value).length !== keys.length ||
    keys.some((key) => !Object.hasOwn(value, key))
  )
    throw new Error("Sync: unsupported or missing fields");
}
export function identity(value: Identity) {
  for (const text of [value.datasetId, value.generationId])
    if (typeof text !== "string" || !text || text.length > 200)
      throw new Error("Sync: invalid identity");
}
export function locator(change: Pick<Change, "table" | "key">) {
  return canonical([change.table, change.key]);
}
export function changeFor(table: string, rows: BackupRow[]): Change {
  if (!Object.hasOwn(recordSchema, table) || !rows.length)
    throw new Error("Sync: choose a supported nonempty record");
  const key = recordSchema[table as Table].keys.map(
    (column) => rows[0][column],
  );
  return {
    table: table as Table,
    key: key as (string | number)[],
    rows: rows.map((row) => ({ ...row })),
  };
}
export function groupRecords(data: Record<string, BackupRow[]>): Change[] {
  const groups = new Map<string, Change>();
  for (const table of Object.keys(recordSchema) as Table[])
    for (const row of data[table] ?? []) {
      const c = changeFor(table, [row]),
        id = locator(c),
        old = groups.get(id);
      if (old) {
        if (!recordSchema[table].collection)
          throw new Error("Sync: duplicate record identity");
        old.rows!.push({ ...row });
      } else groups.set(id, c);
    }
  return [...groups.values()];
}
export function validateBatch(raw: unknown): Batch {
  const serialized = JSON.stringify(raw);
  if (
    !serialized ||
    serialized.length > MAX_BYTES ||
    new TextEncoder().encode(serialized).length > MAX_BYTES
  )
    throw new Error("Sync: batch exceeds 2 MiB");
  const b = object(raw);
  if (b.version !== 1 && b.version !== 2)
    throw new Error("Sync: unsupported batch version");
  exact(b, [
    "version",
    "id",
    "datasetId",
    "generationId",
    "parents",
    "changes",
    ...(b.version === 2 ? ["author", "sequence"] : []),
  ]);
  identity(b as Identity);
  if (
    b.version === 2 &&
    (typeof b.author !== "string" ||
      !/^[a-f0-9]{32}$/.test(b.author) ||
      !Number.isSafeInteger(b.sequence) ||
      b.sequence < 1)
  )
    throw new Error("Sync: invalid batch author or sequence");
  if (
    !Array.isArray(b.parents) ||
    b.parents.length > 2048 ||
    new Set(b.parents).size !== b.parents.length ||
    b.parents.some(
      (id: unknown) => typeof id !== "string" || !/^[a-f0-9]{64}$/.test(id),
    )
  )
    throw new Error("Sync: invalid ancestry");
  if (!Array.isArray(b.changes) || b.changes.length > 10000)
    throw new Error("Sync: invalid changes");
  const seen = new Set<string>();
  for (const rawChange of b.changes) {
    const c = object(rawChange);
    exact(c, ["table", "key", "rows"]);
    if (typeof c.table !== "string" || !Object.hasOwn(recordSchema, c.table))
      throw new Error("Sync: unsupported table");
    const schema = recordSchema[c.table as Table];
    if (
      !Array.isArray(c.key) ||
      c.key.length !== schema.keys.length ||
      c.key.some(
        (v: unknown) =>
          typeof v !== "string" &&
          (!Number.isSafeInteger(v) || typeof v !== "number"),
      )
    )
      throw new Error("Sync: invalid record key");
    schema.keys.forEach((column, index) => {
      const value = c.key[index];
      if (column === "singleton") {
        if (value !== 1) throw new Error("Sync: invalid singleton key");
        return;
      }
      if (typeof value !== "string" || !value.trim() || value.length > 1000)
        throw new Error("Sync: invalid text key");
      if (column === "date" || column === "effective_date") {
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
          parseDate(value, true) !== value
        )
          throw new Error("Sync: invalid date key");
      }
      if (column === "month") {
        if (!/^\d{4}-\d{2}$/.test(value))
          throw new Error("Sync: invalid month key");
        parseDate(value + "-01", true);
      }
      if (
        column === "check_key" &&
        ![
          "statement",
          "cash",
          "quantities",
          "prices",
          "income",
          "bonds",
          "scope",
        ].includes(value)
      )
        throw new Error("Sync: invalid review check key");
      if (column === "source_kind" && !["income", "redemption"].includes(value))
        throw new Error("Sync: invalid actual source key");
    });
    if (c.rows !== null) {
      if (
        !Array.isArray(c.rows) ||
        !c.rows.length ||
        (!schema.collection && c.rows.length !== 1)
      )
        throw new Error("Sync: invalid record rows");
      for (const row of c.rows) {
        const r = object(row);
        const columns = [...schema.columns];
        // Old batches remain verifiable with the exact bytes that created their IDs.
        exact(r, c.table === "transactions" && !Object.hasOwn(r, "gross_disposal_proceeds")
          ? columns.filter(column => column !== "gross_disposal_proceeds")
          : columns);
        for (const value of Object.values(r))
          if (
            value !== null &&
            typeof value !== "string" &&
            (typeof value !== "number" || !Number.isSafeInteger(value))
          )
            throw new Error("Sync: invalid row value");
        if (canonical(schema.keys.map((k) => r[k])) !== canonical(c.key))
          throw new Error("Sync: record key does not match row");
      }
    }
    const key = locator(c as Change);
    if (seen.has(key)) throw new Error("Sync: repeated change identity");
    seen.add(key);
  }
  const { id, ...body } = b;
  if (typeof id !== "string" || id !== sha256(canonical(body)))
    throw new Error("Sync: batch identity mismatch");
  return JSON.parse(JSON.stringify(b)) as Batch;
}
export function makeBatch(
  ids: Identity,
  parents: string[],
  changes: Change[],
  author?: { id: string; sequence: number },
): Batch {
  const body = {
    version: author ? (2 as const) : (1 as const),
    ...(author ? { author: author.id, sequence: author.sequence } : {}),
    datasetId: ids.datasetId,
    generationId: ids.generationId,
    parents: [...parents].sort(),
    changes: [...changes].sort((a, b) => locator(a).localeCompare(locator(b))),
  };
  return validateBatch({ ...body, id: sha256(canonical(body)) });
}
