import { useEffect, useState } from "react";
import { request, write } from "./api.ts";
import {
  chooseVersion,
  replacementSources,
  syncPhaseLabel,
} from "@financial-life/sync/presentation";
import type {
  SyncStatus,
  Resolution,
  EnrollmentPreview,
  JoinPreview,
  ReplacementPreview,
} from "@financial-life/sync/presentation";
export function downloadSync(value: unknown, label: string) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `financial-life-${label}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Sync({
  onStatus,
  currentStatus,
}: {
  onStatus: (s: SyncStatus) => void;
  currentStatus: SyncStatus | null;
}) {
  const [status, setStatus] = useState<SyncStatus | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [enrollment, setEnrollment] = useState<EnrollmentPreview | null>(null),
    [suffix, setSuffix] = useState(""),
    [saved, setSaved] = useState(false);
  const [connection, setConnection] = useState(""),
    [secret, setSecret] = useState(""),
    [join, setJoin] = useState<JoinPreview | null>(null),
    [replacement, setReplacement] = useState<ReplacementPreview | null>(null),
    [confirmed, setConfirmed] = useState(false);
  const [resolution, setResolution] = useState<Resolution | null>(null),
    [draft, setDraft] = useState("[]");
  const [recoveries, setRecoveries] = useState<
    { id: string; createdAt: string; counts: Record<string, number> }[]
  >([]);
  useEffect(() => {
    if (currentStatus) setStatus(currentStatus);
  }, [currentStatus]);
  async function refresh() {
    const s = await request<SyncStatus>("/api/sync/status");
    setStatus(s);
    onStatus(s);
    setRecoveries(await request("/api/sync/recoveries"));
  }
  useEffect(() => {
    void refresh().catch((e) => setError(e.message));
  }, []);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      try {
        await refresh();
      } catch {
        /* Keep the original operation error and existing drafts. */
      }
      setBusy(false);
    }
  }
  const action = <T,>(name: string, body: unknown = {}) =>
    write<T>("/api/sync/" + name, body);
  const counts = join?.counts ?? replacement?.counts;
  return (
    <div className="sync-settings">
      <h1>Sync</h1>
      <p>
        Exchange encrypted financial data with your connected devices when you
        choose Sync now.
      </p>
      <section aria-labelledby="sync-status">
        <h2 id="sync-status">
          {status ? syncPhaseLabel(status.phase) : "Loading sync status…"}
        </h2>
        <p role="status">{status?.message}</p>
        {status?.reason && <p className="notice">{status.reason}</p>}
        {status && (
          <dl>
            <dt>Pending records</dt>
            <dd>{status.pendingChanges}</dd>
            <dt>Pending batches</dt>
            <dd>{status.pendingUploads}</dd>
            <dt>Last exchange</dt>
            <dd>
              {status.lastSyncAt
                ? new Date(status.lastSyncAt).toLocaleString()
                : "No completed exchange"}
            </dd>
          </dl>
        )}
        <p className="field-help">
          Status covers changes observed in the last exchange. Another offline
          device can still have pending changes.
        </p>
        <div className="form-actions">
          <button
            className="primary"
            disabled={busy || !status?.enrolled}
            onClick={() =>
              void run(async () => {
                await action("now");
                setMessage("Exchange finished. Review the current status.");
              })
            }
          >
            Sync now
          </button>
          <button disabled={busy} onClick={() => void run(refresh)}>
            Refresh status
          </button>
        </div>
      </section>
      {busy && <p role="status">Working. Your local data remains available.</p>}
      {error && (
        <p role="alert" className="error-list">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      {status?.blocked && status.phase === "conflict" && (
        <section>
          <h2>Resolve conflicting records</h2>
          <p>
            Financial views remain readable. Ordinary edits, imports and quote
            saves are disabled until all linked records pass validation.
          </p>
          <button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                setResolution(await request("/api/sync/resolution"));
              })
            }
          >
            Review current conflicts
          </button>
          {resolution && (
            <>
              <p>{resolution.message}</p>
              {resolution.conflicts.map((c, i) => (
                <section className="sync-conflict" key={i}>
                  <h3>
                    {c.record.table} · {c.record.key.join(" / ")}
                  </h3>
                  <div className="sync-versions">
                    {c.versions.map((v, j) => (
                      <div key={v.batchId}>
                        <h4>Version {j + 1}</h4>
                        <p className="field-help">
                          Batch <code>{v.batchId}</code>
                        </p>
                        <pre>{JSON.stringify(v.rows, null, 2)}</pre>
                        {v.rows === null && (
                          <p>This version deletes the complete record.</p>
                        )}
                        <button
                          disabled={busy}
                          onClick={() =>
                            void run(async () =>
                              setDraft(chooseVersion(draft, c.record, v.rows)),
                            )
                          }
                        >
                          Use version {j + 1} for record {i + 1}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
              <details>
                <summary>
                  All observed records and local data for linked corrections
                </summary>
                <pre>{JSON.stringify(resolution.records, null, 2)}</pre>
              </details>
              <label className="field">
                Complete record corrections (JSON)
                <textarea
                  rows={16}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  spellCheck={false}
                />
              </label>
              <p className="field-help">
                Each entry has table, key and rows. Use a complete row
                collection, or null to delete. Include linked corrections
                together. The complete dataset is validated before saving. An
                empty array confirms concurrent resolutions only when their
                combined data is valid.
              </p>
              <div className="form-actions">
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await action("resolve", {
                        token: resolution.token,
                        changes: JSON.parse(draft),
                      });
                      setResolution(null);
                      setDraft("[]");
                    })
                  }
                >
                  Validate and save resolution
                </button>
                <button
                  disabled={busy}
                  onClick={() =>
                    downloadSync(
                      { token: resolution.token, changes: draft },
                      "resolution-draft",
                    )
                  }
                >
                  Export correction draft
                </button>
              </div>
            </>
          )}
        </section>
      )}
      <section>
        <h2>Google Drive connection</h2>
        <p>
          Google sign-in grants access to app-created files. It cannot recover
          the encryption secret.
        </p>
        <div className="form-actions">
          <button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await action("sign-in");
                setMessage(
                  "Google sign-in completed. Choose enrollment or reconnect below.",
                );
              })
            }
          >
            Sign in to Google
          </button>
          <button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await action("sign-out");
                setMessage(
                  "Signed out on this desktop. Financial data and pending changes are retained.",
                );
              })
            }
          >
            Sign out of Google
          </button>
        </div>
        {!status?.enrolled && (
          <>
            <h3>Start from this desktop</h3>
            <p>
              Initialize one shared dataset from the current desktop records.
              Save the recovery secret separately before publishing.
            </p>
            <button
              disabled={busy || !!enrollment || !!join}
              onClick={() =>
                void run(async () => {
                  setEnrollment(await action("enroll/preview"));
                  setSaved(false);
                  setSuffix("");
                })
              }
            >
              Prepare desktop enrollment
            </button>
          </>
        )}
        {enrollment && (
          <fieldset disabled={busy}>
            <legend>Retain your recovery secret</legend>
            <p>
              Keep the complete secret in a password manager or another private
              location. It will not be included in the connection file.
            </p>
            <p className="sync-secret" data-private>
              {enrollment.secret}
            </p>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={saved}
                onChange={(e) => setSaved(e.target.checked)}
              />
              I saved the complete recovery secret separately.
            </label>
            <label className="field">
              Last eight characters of the saved secret
              <input
                autoComplete="off"
                value={suffix}
                onChange={(e) => setSuffix(e.target.value)}
                maxLength={8}
              />
            </label>
            <div className="form-actions">
              <button
                className="primary"
                disabled={!saved || suffix.length !== 8}
                onClick={() =>
                  void run(async () => {
                    await action("enroll/confirm", {
                      token: enrollment.token,
                      suffix,
                    });
                    setEnrollment(null);
                    setSuffix("");
                  })
                }
              >
                Confirm retention and publish
              </button>
              <button
                onClick={() =>
                  void run(async () => {
                    await action("cancel", { token: enrollment.token });
                    setEnrollment(null);
                    setSuffix("");
                  })
                }
              >
                Cancel enrollment
              </button>
            </div>
          </fieldset>
        )}
        {status?.connection && (
          <>
            <p>
              Dataset: <code>{status.connection.datasetId}</code>
            </p>
            <button
              disabled={busy}
              onClick={() => downloadSync(status.connection, "sync-connection")}
            >
              Export connection file
            </button>
            <p className="field-help">
              Transfer this file and the recovery secret separately to Android.
              The connection file contains no financial records or secret.
            </p>
          </>
        )}
      </section>
      <section>
        <h2>Connect or recover a device</h2>
        <p>
          Joining downloads the shared dataset. It retains the current dataset
          and pending replica state in a local recovery copy before replacement.
        </p>
        <fieldset disabled={busy || !!enrollment}>
          <legend>Desktop connection file and recovery secret</legend>
          <label className="field">
            Choose connection file
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f)
                  void run(async () => {
                    if (f.size > 4096)
                      throw new Error("Choose the small sync connection file.");
                    setConnection(await f.text());
                    setJoin(null);
                    setConfirmed(false);
                  });
              }}
            />
          </label>
          <label className="field">
            Connection JSON
            <textarea
              value={connection}
              onChange={(e) => {
                setConnection(e.target.value);
                setJoin(null);
                setConfirmed(false);
              }}
              rows={4}
            />
          </label>
          <label className="field">
            Recovery secret
            <input
              type="password"
              autoComplete="off"
              value={secret}
              onChange={(e) => {
                setSecret(e.target.value);
                setJoin(null);
                setConfirmed(false);
              }}
            />
          </label>
          <div className="form-actions">
            <button
              disabled={!connection || !secret || status?.phase === "conflict"}
              onClick={() =>
                void run(async () => {
                  setJoin(
                    await action("join/preview", {
                      connection: JSON.parse(connection),
                      secret,
                    }),
                  );
                  setReplacement(null);
                  setConfirmed(false);
                  setSecret("");
                })
              }
            >
              Preview shared dataset
            </button>
            <button
              disabled={!status?.enrolled || !secret}
              onClick={() =>
                void run(async () => {
                  await action("restore-key", { secret });
                  setSecret("");
                  setMessage("Recovery secret restored to secure storage.");
                })
              }
            >
              Restore local encryption key
            </button>
          </div>
        </fieldset>
      </section>
      {status?.enrolled && status.phase !== "conflict" && (
        <section>
          <h2>Replacement generation</h2>
          <p>
            Use this only after a restore or a shared dataset replacement.
            Publishing creates a new shared generation. Other devices must
            explicitly join it.
          </p>
          <div className="form-actions">
            <button
              disabled={busy || !!join}
              onClick={() =>
                void run(async () => {
                  setReplacement(
                    await action("replacement/preview", { source: "local" }),
                  );
                  setJoin(null);
                  setConfirmed(false);
                })
              }
            >
              Preview publishing local dataset
            </button>
            {replacementSources(status.details).map((id) => (
              <button
                disabled={busy || !!join}
                key={id}
                onClick={() =>
                  void run(async () => {
                    setReplacement(
                      await action("replacement/preview", { source: id }),
                    );
                    setJoin(null);
                    setConfirmed(false);
                  })
                }
              >
                Preview shared generation {id}
              </button>
            ))}
          </div>
        </section>
      )}
      {counts && (
        <section>
          <h2>Confirm dataset replacement</h2>
          <dl>
            {Object.entries(counts).map(([table, n]) => (
              <div key={table}>
                <dt>{table.replaceAll("_", " ")}</dt>
                <dd>{n}</dd>
              </div>
            ))}
          </dl>
          <p>
            The current local data and pending changes will be retained in a
            recovery copy. They will not be replayed into the new dataset.
          </p>
          <label className="checkbox">
            <input
              type="checkbox"
              disabled={busy}
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            Retain a recovery copy and replace this device’s dataset.
          </label>
          <div className="form-actions">
            <button
              className="primary"
              disabled={busy || !confirmed}
              onClick={() =>
                void run(async () => {
                  await action(join ? "join/confirm" : "replacement/confirm", {
                    token: (join ?? replacement)!.token,
                    confirmed,
                  });
                  setJoin(null);
                  setReplacement(null);
                  setConfirmed(false);
                })
              }
            >
              Confirm replacement
            </button>
            <button
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await action("cancel", {
                    token: (join ?? replacement)!.token,
                  });
                  setJoin(null);
                  setReplacement(null);
                  setConfirmed(false);
                })
              }
            >
              Cancel replacement
            </button>
          </div>
        </section>
      )}
      <section>
        <h2>Sync recovery copies</h2>
        <p>
          These are local copies retained before connection or generation
          replacement. Manual JSON backups remain in Settings.
        </p>
        {recoveries.length === 0 && <p>No sync recovery copies yet.</p>}
        {recoveries.map((r) => (
          <div key={r.id} className="sync-recovery">
            <p>
              {new Date(r.createdAt).toLocaleString()} ·{" "}
              {Object.values(r.counts).reduce((a, b) => a + b, 0)} retained rows
            </p>
            <button
              disabled={busy}
              onClick={() =>
                void run(async () =>
                  downloadSync(
                    await request(
                      "/api/sync/recoveries/" + encodeURIComponent(r.id),
                    ),
                    "sync-recovery",
                  ),
                )
              }
            >
              Export recovery copy
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
