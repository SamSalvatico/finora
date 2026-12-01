import type { createCoordinator } from "./coordinator.ts";
export type SyncCore = ReturnType<typeof createCoordinator>;
export type SyncStatus = ReturnType<SyncCore["status"]>;
export type SyncStart = Awaited<ReturnType<SyncCore["startSync"]>>;
export type Resolution = ReturnType<SyncCore["resolution"]>;
export type EnrollmentPreview = Awaited<
  ReturnType<SyncCore["prepareEnrollment"]>
>;
export type ReplacementPreview = Awaited<
  ReturnType<SyncCore["prepareReplacement"]>
>;
export type JoinPreview = Awaited<ReturnType<SyncCore["previewJoin"]>>;
export const syncPhaseLabel = (phase: SyncStatus["phase"]) =>
  ({
    "not-connected": "Not connected",
    preparing: "Setup in progress",
    syncing: "Syncing",
    pending: "Pending changes",
    "up-to-date": "Observed changes exchanged",
    conflict: "Conflicts need review",
    failed: "Sync failed",
    "replacement-required": "Dataset choice required",
  })[phase];
/** Editing JSON stays local to the screen. A bad draft is never silently replaced. */
export function chooseVersion(
  draft: string,
  record: { readonly table: string; readonly key: readonly unknown[] },
  rows: unknown[] | null,
) {
  const changes = JSON.parse(draft);
  if (!Array.isArray(changes))
    throw new Error("Corrections must be a JSON array of complete records.");
  const key = JSON.stringify([record.table, record.key]);
  return JSON.stringify(
    [
      ...changes.filter((c) => JSON.stringify([c.table, c.key]) !== key),
      { ...record, rows },
    ],
    null,
    2,
  );
}
export function replacementSources(details: unknown): string[] {
  const raw = details as { kind?: string; details?: unknown } | null;
  if (raw?.kind !== "generation") return [];
  const list = Array.isArray(raw.details) ? raw.details : [raw.details];
  return list.flatMap((d) =>
    d && typeof d === "object" && typeof d.generationId === "string"
      ? [d.generationId]
      : [],
  );
}

export function googleSignInMessage(result: {
  connected: boolean;
  cancelled?: boolean;
}) {
  return result.connected
    ? "Google sign-in completed. Choose Sync now to synchronize."
    : "Google sign-in was cancelled. Local data and pending changes were retained.";
}
