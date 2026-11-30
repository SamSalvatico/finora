import { useState } from "react";
import { View } from "react-native";
import { Button, Checkbox, Text, List } from "react-native-paper";
import type { Database } from "@financial-life/data/database";
import { mobileSync } from "../sync/runtime";
import {
  chooseVersion,
  replacementSources,
  syncPhaseLabel,
} from "@financial-life/sync/presentation";
import type {
  Resolution,
  JoinPreview,
  ReplacementPreview,
} from "@financial-life/sync/presentation";
import { Page, Section, Notice, Field, Row, ErrorMessage } from "../components";
import { pickBackup, shareJson } from "../transfer";
export function Sync({
  db,
  onChanged,
}: {
  db: Database;
  onChanged: () => void;
}) {
  const sync = mobileSync(db),
    status = sync.status();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [connection, setConnection] = useState(""),
    [secret, setSecret] = useState(""),
    [join, setJoin] = useState<JoinPreview | null>(null),
    [replacement, setReplacement] = useState<ReplacementPreview | null>(null),
    [confirmed, setConfirmed] = useState(false);
  const [resolution, setResolution] = useState<Resolution | null>(null),
    [draft, setDraft] = useState("[]");
  async function run(action: () => Promise<void> | void) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (e) {
      setError(ErrorMessage(e));
    } finally {
      setBusy(false);
      onChanged();
    }
  }
  const clearPreview = () => {
    setJoin(null);
    setReplacement(null);
    setConfirmed(false);
  };
  const counts = join?.counts ?? replacement?.counts;
  return (
    <Page>
      <Text variant="headlineSmall" accessibilityRole="header">
        Sync
      </Text>
      <Notice>
        Exchange encrypted financial data only when you choose Sync now. Manual
        JSON transfer remains in Transfer.
      </Notice>
      <Section title={syncPhaseLabel(status.phase)}>
        <Text accessibilityLiveRegion="polite">{status.message}</Text>
        {status.reason && <Notice>{status.reason}</Notice>}
        <Text>
          Pending records: {status.pendingChanges} · Pending batches:{" "}
          {status.pendingUploads}
        </Text>
        <Text>
          Last exchange:{" "}
          {status.lastSyncAt
            ? new Date(status.lastSyncAt).toLocaleString()
            : "None"}
        </Text>
        <Notice>
          Status covers observed changes. An offline device can still have
          pending changes.
        </Notice>
        <Button
          mode="contained"
          icon="sync"
          disabled={busy || !status.enrolled}
          loading={busy}
          onPress={() =>
            run(async () => {
              await sync.syncNow();
              setMessage("Exchange finished. Review the current status.");
            })
          }
          contentStyle={{ minHeight: 48 }}
        >
          Sync now
        </Button>
        <Button
          disabled={busy}
          onPress={() => run(() => {})}
          contentStyle={{ minHeight: 48 }}
        >
          Refresh status
        </Button>
      </Section>
      {error && <Notice error>{error}</Notice>}
      {message && <Text accessibilityLiveRegion="polite">{message}</Text>}
      <Section title="Google Drive connection">
        <Notice>
          Start the shared dataset on desktop. Transfer its connection file and
          recovery secret separately. Google sign-in cannot recover the secret.
        </Notice>
        <Button
          mode="outlined"
          disabled={busy || status.phase === "conflict"}
          onPress={() =>
            run(async () => {
              const raw = await pickBackup();
              if (raw !== null) {
                setConnection(JSON.stringify(raw, null, 2));
                clearPreview();
              }
            })
          }
          contentStyle={{ minHeight: 48 }}
        >
          Choose desktop connection file
        </Button>
        <Field
          label="Connection JSON"
          value={connection}
          multiline
          onChange={(value) => {
            setConnection(value);
            clearPreview();
          }}
        />
        <Field
          label="Recovery secret"
          value={secret}
          secret
          onChange={(value) => {
            setSecret(value);
            clearPreview();
          }}
        />
        <Button
          mode="outlined"
          disabled={busy || (!status.enrolled && !connection)}
          onPress={() =>
            run(async () => {
              await sync.signIn(
                status.enrolled
                  ? undefined
                  : JSON.parse(connection).webClientId,
              );
              setMessage(
                "Google sign-in completed. Preview the shared dataset to connect.",
              );
            })
          }
          contentStyle={{ minHeight: 48 }}
        >
          Sign in to Google
        </Button>
        <Button
          mode="contained"
          disabled={
            busy || !connection || !secret || status.phase === "conflict"
          }
          onPress={() =>
            run(async () => {
              setJoin(await sync.previewJoin(JSON.parse(connection), secret));
              setReplacement(null);
              setConfirmed(false);
              setSecret("");
            })
          }
          contentStyle={{ minHeight: 48 }}
        >
          Preview shared dataset
        </Button>
        <Button
          mode="outlined"
          disabled={busy || !status.enrolled || !secret}
          onPress={() =>
            run(async () => {
              await sync.restoreKey(secret);
              setSecret("");
              setMessage("Recovery secret restored to Android secure storage.");
            })
          }
          contentStyle={{ minHeight: 48 }}
        >
          Restore local encryption key
        </Button>
        <Button
          disabled={busy}
          onPress={() =>
            run(async () => {
              await sync.signOut();
              setMessage(
                "Signed out on this phone. Local data and pending changes are retained.",
              );
            })
          }
          contentStyle={{ minHeight: 48 }}
        >
          Sign out of Google
        </Button>
        {status.connection && (
          <>
            <Text selectable>Dataset: {status.connection.datasetId}</Text>
            <Button
              mode="outlined"
              disabled={busy}
              onPress={() =>
                run(() => shareJson(status.connection, "sync-connection"))
              }
              contentStyle={{ minHeight: 48 }}
            >
              Export connection file
            </Button>
          </>
        )}
      </Section>
      {status.blocked && status.phase === "conflict" && (
        <Section title="Resolve conflicting records">
          <Notice>
            Financial views remain readable. Ordinary edits, imports and quote
            saves are disabled until all linked records pass validation.
          </Notice>
          <Button
            mode="outlined"
            disabled={busy}
            onPress={() => run(() => setResolution(sync.resolution()))}
            contentStyle={{ minHeight: 48 }}
          >
            Review current conflicts
          </Button>
          {resolution && (
            <>
              <Text>{resolution.message}</Text>
              {resolution.conflicts.map((c, i) => (
                <Section
                  key={i}
                  title={`${c.record.table} · ${c.record.key.join(" / ")}`}
                >
                  {c.versions.map((v, j) => (
                    <Row
                      key={v.batchId}
                      title={`Version ${j + 1}`}
                      detail={`Batch ${v.batchId}`}
                    >
                      <Text selectable>{JSON.stringify(v.rows, null, 2)}</Text>
                      {v.rows === null && (
                        <Notice>
                          This version deletes the complete record.
                        </Notice>
                      )}
                      <Button
                        mode="outlined"
                        disabled={busy}
                        onPress={() =>
                          run(() =>
                            setDraft(chooseVersion(draft, c.record, v.rows)),
                          )
                        }
                        contentStyle={{ minHeight: 48 }}
                      >
                        Use version {j + 1} for record {i + 1}
                      </Button>
                    </Row>
                  ))}
                </Section>
              ))}
              <List.Accordion title="Linked records and local data">
                <Text selectable>
                  {JSON.stringify(resolution.records, null, 2)}
                </Text>
              </List.Accordion>
              <Notice>
                Corrections are a JSON array. Each entry contains table, key and
                complete rows, or null to delete. Include linked corrections
                together. The full dataset must pass validation. An empty array
                can confirm valid concurrent resolutions.
              </Notice>
              <Field
                label="Complete record corrections (JSON)"
                multiline
                value={draft}
                onChange={setDraft}
              />
              <Button
                mode="contained"
                disabled={busy}
                onPress={() =>
                  run(async () => {
                    await sync.resolve(resolution.token, JSON.parse(draft));
                    setResolution(null);
                    setDraft("[]");
                  })
                }
                contentStyle={{ minHeight: 48 }}
              >
                Validate and save resolution
              </Button>
              <Button
                mode="outlined"
                disabled={busy}
                onPress={() =>
                  run(() =>
                    shareJson(
                      { token: resolution.token, changes: draft },
                      "resolution-draft",
                    ),
                  )
                }
                contentStyle={{ minHeight: 48 }}
              >
                Export correction draft
              </Button>
            </>
          )}
        </Section>
      )}
      {status.enrolled && status.phase !== "conflict" && (
        <Section title="Replacement generation">
          <Notice>
            Use after a restore or shared replacement. Publishing starts a new
            generation. Other devices must explicitly join it.
          </Notice>
          <Button
            mode="outlined"
            disabled={busy || !!join}
            onPress={() =>
              run(async () => {
                setReplacement(await sync.prepareReplacement("local"));
                setConfirmed(false);
              })
            }
            contentStyle={{ minHeight: 48 }}
          >
            Preview publishing local dataset
          </Button>
          {replacementSources(status.details).map((id) => (
            <View key={id}>
              <Text selectable>{id}</Text>
              <Button
                mode="outlined"
                disabled={busy || !!join}
                onPress={() =>
                  run(async () => {
                    setReplacement(await sync.prepareReplacement(id));
                    setConfirmed(false);
                  })
                }
                contentStyle={{ minHeight: 48 }}
              >
                Preview this shared generation
              </Button>
            </View>
          ))}
        </Section>
      )}
      {counts && (
        <Section title="Confirm dataset replacement">
          {Object.entries(counts).map(([table, n]) => (
            <Row
              key={table}
              title={table.replaceAll("_", " ")}
              detail={`${n} incoming rows`}
            />
          ))}
          <Notice>
            The current dataset and pending replica state will be retained in a
            recovery copy before replacement. Pending changes will not be
            replayed into the new dataset.
          </Notice>
          <Checkbox.Item
            label="Retain a recovery copy and replace this phone's dataset"
            status={confirmed ? "checked" : "unchecked"}
            disabled={busy}
            onPress={() => setConfirmed(!confirmed)}
            labelStyle={{ flexShrink: 1 }}
          />
          <Button
            mode="contained"
            disabled={busy || !confirmed}
            onPress={() =>
              run(async () => {
                if (join) await sync.confirmJoin(join.token, confirmed);
                else
                  await sync.publishReplacement(replacement!.token, confirmed);
                clearPreview();
              })
            }
            contentStyle={{ minHeight: 48 }}
          >
            Confirm replacement
          </Button>
          <Button
            mode="outlined"
            disabled={busy}
            onPress={() =>
              run(async () => {
                await sync.cancelSetup((join ?? replacement)!.token);
                clearPreview();
              })
            }
            contentStyle={{ minHeight: 48 }}
          >
            Cancel replacement
          </Button>
        </Section>
      )}
      <Section title="Sync recovery copies">
        <Notice>
          Local recovery copies from connection and generation changes. Export
          contains unencrypted financial records. Store it privately.
        </Notice>
        {sync.recoveryCopies().length === 0 && (
          <Text>No sync recovery copies yet.</Text>
        )}
        {sync.recoveryCopies().map((r) => (
          <Row
            key={r.id}
            title={new Date(r.createdAt).toLocaleString()}
            detail={`${Object.values(r.counts).reduce((a, b) => a + b, 0)} retained rows`}
          >
            <Button
              mode="outlined"
              disabled={busy}
              onPress={() =>
                run(() => shareJson(sync.exportRecovery(r.id), "sync-recovery"))
              }
              contentStyle={{ minHeight: 48 }}
            >
              Export recovery copy
            </Button>
          </Row>
        ))}
      </Section>
    </Page>
  );
}
