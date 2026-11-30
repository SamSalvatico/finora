import type { Batch } from "./protocol.ts";
import type { Publication } from "./generations.ts";
export function causalClosure(
  heads: string[],
  batches: Map<string, Batch>,
): Batch[] {
  const seen = new Set<string>(),
    pending = [...heads];
  while (pending.length) {
    const id = pending.pop()!;
    if (seen.has(id)) continue;
    const batch = batches.get(id);
    if (!batch)
      throw new Error(
        "Sync download is incomplete; a required parent is missing",
      );
    seen.add(id);
    if (seen.size > 2048)
      throw new Error("Sync history exceeds the supported batch limit");
    pending.push(...batch.parents);
  }
  return [...seen].sort().map((id) => batches.get(id)!);
}
export function concurrentResolutions(
  publications: Publication[],
  batches: Map<string, Batch>,
): boolean {
  const resolutions = publications.filter((p) => p.resolution);
  const closure = new Map(
    resolutions.map((p) => [
      p.id,
      new Set(causalClosure(p.heads, batches).map((b) => b.id)),
    ]),
  );
  return (
    resolutions.filter(
      (p) =>
        !resolutions.some(
          (other) =>
            other.id !== p.id &&
            p.heads.every((head) => closure.get(other.id)!.has(head)),
        ),
    ).length > 1
  );
}
