import type { PortableBackup, BackupRow } from "@financial-life/data/backups";
import { checksum } from "@financial-life/data/portable/backups";
import { validateBatch, locator, groupRecords, canonical } from "./protocol.ts";
import type { Batch, Change, Identity } from "./protocol.ts";
import { recordSchema } from "./schema.ts";
export type Conflict = {
  record: Pick<Change, "table" | "key">;
  versions: { batchId: string; rows: BackupRow[] | null }[];
};
export type MergeResult =
  | { status: "ready"; backup: PortableBackup; frontier: string[] }
  | { status: "incomplete"; missing: string[] }
  | { status: "conflict"; conflicts: Conflict[]; frontier: string[] }
  | { status: "invalid"; message: string; frontier: string[] };
/** Pure staging only. The caller retains its last valid dataset until a candidate commits atomically. */
export function reconcile(
  base: PortableBackup,
  identity: Identity,
  input: unknown[],
  validate: (backup: unknown) => PortableBackup,
): MergeResult {
  base = validate(base);
  if (input.length > 2048)
    throw new Error(
      "Sync: verification foundation supports at most 2048 batches",
    );
  const batches = new Map<string, Batch>();
  for (const raw of input) {
    const b = validateBatch(raw);
    if (
      b.datasetId !== identity.datasetId ||
      b.generationId !== identity.generationId
    )
      throw new Error("Sync: dataset or generation mismatch");
    const old = batches.get(b.id);
    if (old && canonical(old) !== canonical(b))
      throw new Error("Sync: duplicate batch identity mismatch");
    batches.set(b.id, b);
  }
  const missing = [
    ...new Set(
      [...batches.values()].flatMap((b) =>
        b.parents.filter((p) => !batches.has(p)),
      ),
    ),
  ].sort();
  if (missing.length) return { status: "incomplete", missing };
  const ancestors = new Map<string, Set<string>>(),
    pending = [...batches.values()].sort((a, b) => a.id.localeCompare(b.id));
  while (pending.length) {
    const index = pending.findIndex((b) =>
      b.parents.every((p) => ancestors.has(p)),
    );
    if (index < 0) throw new Error("Sync: ancestry cycle");
    const [b] = pending.splice(index, 1),
      all = new Set<string>();
    for (const p of b.parents) {
      all.add(p);
      for (const ancestor of ancestors.get(p)!) all.add(ancestor);
    }
    ancestors.set(b.id, all);
  }
  const frontier = [...batches.keys()]
    .filter((id) => ![...batches.values()].some((b) => b.parents.includes(id)))
    .sort();
  const writes = new Map<string, { change: Change; batchId: string }[]>();
  for (const b of [...batches.values()].sort((a, b) =>
    a.id.localeCompare(b.id),
  ))
    for (const c of b.changes) {
      const key = locator(c);
      const change = c.table === "transactions" && c.rows
        ? { ...c, rows: c.rows.map(row => ({ gross_disposal_proceeds: null, ...row })) }
        : c;
      writes.set(key, [...(writes.get(key) ?? []), { change, batchId: b.id }]);
    }
  const records = new Map(groupRecords(base.data).map((c) => [locator(c), c]));
  const conflicts: Conflict[] = [];
  for (const [key, versions] of writes) {
    const surviving = versions.filter(
      (v) =>
        !versions.some((other) => ancestors.get(other.batchId)!.has(v.batchId)),
    );
    if (
      surviving.length > 1 &&
      new Set(surviving.map((v) => canonical(v.change.rows))).size > 1
    ) {
      conflicts.push({
        record: {
          table: surviving[0].change.table,
          key: surviving[0].change.key,
        },
        versions: surviving.map((v) => ({
          batchId: v.batchId,
          rows: v.change.rows,
        })),
      });
    } else records.set(key, surviving[0].change);
  }
  if (conflicts.length) return { status: "conflict", conflicts, frontier };
  const data = Object.fromEntries(
    Object.keys(recordSchema).map((table) => [table, [] as BackupRow[]]),
  );
  for (const c of records.values()) if (c.rows) data[c.table].push(...c.rows);
  const candidate = { ...base, data, checksum: "" };
  candidate.checksum = checksum(candidate);
  try {
    return { status: "ready", backup: validate(candidate), frontier };
  } catch (error) {
    return {
      status: "invalid",
      message:
        error instanceof Error
          ? error.message
          : "Combined financial dataset is invalid",
      frontier,
    };
  }
}
