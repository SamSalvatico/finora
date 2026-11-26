import { useEffect, useState, useRef, lazy, Suspense } from "react";
import type { Account, Instrument, EntryKind } from "../shared/contracts.ts";
import { request } from "./api.ts";
import { Entry, type EntryState } from "./Entry.tsx";
import { Metadata } from "./Metadata.tsx";
const Reports = lazy(() =>
  import("./Reports.tsx").then((module) => ({ default: module.Reports })),
);
import { Paste } from "./Paste.tsx";
import "./styles.css";
export function App() {
  const [view, setView] = useState<EntryKind | "reports" | "metadata">(
      "transactions",
    ),
    [revision, setRevision] = useState(0),
    [accounts, setAccounts] = useState<Account[]>([]),
    [instruments, setInstruments] = useState<Instrument[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    Promise.all([
      request<Account[]>("/api/accounts"),
      request<Instrument[]>("/api/instruments"),
    ])
      .then(([a, i]) => {
        if (live) {
          setAccounts(a);
          setInstruments(i);
          setError("");
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [revision]);
  const [paste, setPaste] = useState<{
    kind: EntryKind;
    context: Record<string, string>;
  } | null>(null);
  const drafts = useRef<Partial<Record<EntryKind, EntryState>>>({});
  const changed = () => setRevision((n) => n + 1);
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="app-header">
        <span className="wordmark">Financial Life</span>
        <span>
          Personal financial tracker{" "}
          <span className="local-label">Local · EUR</span>
        </span>
      </header>
      <div className="app-layout">
        <nav aria-label="Main navigation">
          <p className="nav-label">Record history</p>
          {(
            [
              ["transactions", "Transactions"],
              ["prices", "Prices"],
              ["cash", "Cash snapshots"],
              ["reports", "Reports"],
              ["metadata", "Accounts & instruments"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              aria-current={view === key ? "page" : undefined}
              onClick={() => setView(key)}
            >
              {label}
            </button>
          ))}
          <p className="nav-note">
            Manual records.
            <br />
            Independent cash.
            <br />
            Dated observations.
          </p>
        </nav>
        <main id="main">
          {error && (
            <p role="alert" className="error-list">
              {error}
            </p>
          )}
          {paste && (
            <div hidden={view !== paste.kind}>
              <Paste
                key={paste.kind}
                kind={paste.kind}
                context={paste.context}
                accounts={accounts}
                instruments={instruments}
                onSaved={changed}
                onClose={() => setPaste(null)}
              />
            </div>
          )}
          {view === "metadata" ? (
            <Metadata
              accounts={accounts}
              instruments={instruments}
              onSaved={changed}
            />
          ) : view === "reports" ? (
            <Suspense fallback={<p role="status">Loading reports…</p>}>
              <Reports accounts={accounts} revision={revision} />
            </Suspense>
          ) : (
            <Entry
              key={view}
              kind={view}
              onPaste={(context) => setPaste({ kind: view, context })}
              initialState={drafts.current[view]}
              onStateChange={(state) => {
                drafts.current[view] = state;
              }}
              accounts={accounts}
              instruments={instruments}
              revision={revision}
              onSaved={changed}
            />
          )}
        </main>
      </div>
      <footer>
        All amounts in EUR. Recorded values may be older than the report date.
      </footer>
    </>
  );
}
