import { useEffect, useRef, useState } from "react";
import { assetTypes, exposureLabels, exposuresByAssetType } from "../shared/contracts.ts";
import type { Account, Instrument, AssetType, Exposure, Price, CashSnapshot } from "../shared/contracts.ts";
import { displayDate, parseDate } from "../shared/input.ts";
import { isStale, latestDates, staleAfterDays } from "../shared/freshness.ts";
import { request, write } from "./api.ts";
const staleDays = staleAfterDays(import.meta.env.VITE_STALE_AFTER_DAYS);
export function Metadata({
  accounts,
  instruments,
  onSaved,
  onPendingChange,
  revision,
  active,
}: {
  accounts: Account[];
  instruments: Instrument[];
  onSaved: () => void;
  onPendingChange?: (pending: boolean) => void;
  revision: number;
  active: boolean;
}) {
  const [observations, setObservations] = useState<{
    snapshots: Record<string, string>;
    prices: Record<string, string>;
  } | null>(null);
  const [observationError, setObservationError] = useState(false);
  useEffect(() => {
    if (!active) return;
    let live = true;
    setObservations(null);
    setObservationError(false);
    Promise.all([
      request<CashSnapshot[]>("/api/cash"),
      request<Price[]>("/api/prices"),
    ]).then(([snapshots, prices]) => {
      if (live) setObservations({
        snapshots: latestDates(snapshots, row => row.accountId),
        prices: latestDates(prices, row => row.instrumentId),
      });
    }).catch(() => {
      if (live) setObservationError(true);
    });
    return () => { live = false; };
  }, [active, revision]);
  function observationDate(date: string | undefined, missing: string) {
    if (observationError) return "Unavailable";
    if (!observations) return "Loading…";
    if (!date) return missing;
    return <div className="observation-date">
      <time dateTime={date}>{displayDate(date)}</time>
      {isStale(date, staleDays) && <span className="stale-badge">Stale</span>}
    </div>;
  }
  const accountBlank = {
    name: "",
    institution: "",
    kind: "broker",
    trackingStart: "",
    trackingEnd: "",
    holdsCash: true,
  };
  const instrumentBlank = {
    name: "",
    isin: "",
    assetType: "etf" as AssetType,
    exposure: "unspecified" as Exposure,
    quotation: "per-unit",
    defaultBrokerId: "",
    market: "", eodhdTicker: "", eodhdExchange: "", eodhdQuotationConfirmed: false,
  };
  const [account, setAccount] = useState(accountBlank),
    [instrument, setInstrument] = useState(instrumentBlank),
    [accountId, setAccountId] = useState(""),
    [instrumentId, setInstrumentId] = useState(""),
    [error, setError] = useState(""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  const saving = useRef(false);
  async function save(kind: "accounts" | "instruments") {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    onPendingChange?.(true);
    setError("");
    setStatus("");
    try {
      const id = kind === "accounts" ? accountId : instrumentId;
      const payload =
        kind === "accounts"
          ? {
              ...account,
              trackingStart: account.trackingStart
                ? parseDate(account.trackingStart)
                : null,
              trackingEnd: account.trackingEnd
                ? parseDate(account.trackingEnd)
                : null,
            }
          : { ...instrument, isin: instrument.isin || null, defaultBrokerId: instrument.defaultBrokerId || null, market: instrument.market || null, eodhdTicker: instrument.eodhdTicker || null, eodhdExchange: instrument.eodhdExchange || null };
      await write(
        "/api/" + kind + (id ? "/" + id : ""),
        payload,
        id ? "PATCH" : "POST",
      );
      if (kind === "accounts") {
        setAccount(accountBlank);
        setAccountId("");
      } else {
        setInstrument(instrumentBlank);
        setInstrumentId("");
      }
      setStatus("Saved " + (kind === "accounts" ? "account" : "instrument"));
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      saving.current = false;
      setBusy(false);
      onPendingChange?.(false);
    }
  }
  async function remove(kind: "accounts" | "instruments", id: string) {
    if (
      !confirm(
        "Delete this " +
          (kind === "accounts" ? "account" : "instrument") +
          "? Referenced records must be handled first.",
      )
    )
      return;
    try {
      await request("/api/" + kind + "/" + id, { method: "DELETE" });
      onSaved();
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <section>
      <h1>Accounts & instruments</h1>
      <p>
        Use distinct account names. An instrument is shared across accounts; its
        ID stays with every transaction and price.
      </p>
      {error && (
        <p role="alert" className="error-list">
          {error}
        </p>
      )}
      <p role="status" className="success">{status}</p>
      <div className="metadata-grid">
        <section>
          <h2>{accountId ? "Edit account" : "New account"}</h2>
          <form
            aria-busy={busy}
            className="stack-form"
            onSubmit={(e) => {
              e.preventDefault();
              void save("accounts");
            }}
          >
            <label>
              Account name
              <input
                required
                value={account.name}
                onChange={(e) =>
                  setAccount({ ...account, name: e.target.value })
                }
              />
            </label>
            <label>
              Institution
              <input
                required
                value={account.institution}
                onChange={(e) =>
                  setAccount({ ...account, institution: e.target.value })
                }
              />
            </label>
            <label>
              Account kind
              <select
                value={account.kind}
                onChange={(e) =>
                  setAccount({ ...account, kind: e.target.value })
                }
              >
                <option value="broker">Broker</option>
                <option value="bank">Bank</option>
              </select>
            </label>
            <label className="checkbox">
              <input
                aria-describedby="cash-tracking-help"
                type="checkbox"
                checked={account.holdsCash}
                onChange={(e) =>
                  setAccount({ ...account, holdsCash: e.target.checked })
                }
              />
              This account holds cash
            </label>
            <p className="field-help" id="cash-tracking-help">
              Turn off for accounts funded directly from another account. Reports
              exclude their cash balance; recorded snapshots are kept.
            </p>
            <label className="field-date">
              Tracking start
              <input
                placeholder="DD/MM/YYYY · optional"
                value={account.trackingStart}
                onChange={(e) =>
                  setAccount({ ...account, trackingStart: e.target.value })
                }
              />
            </label>
            <label className="field-date">
              Tracking end
              <input
                placeholder="DD/MM/YYYY · optional"
                value={account.trackingEnd}
                onChange={(e) =>
                  setAccount({ ...account, trackingEnd: e.target.value })
                }
              />
            </label>
            <div className="form-actions">
              <button className="primary" disabled={busy}>
                Save account
              </button>
              {accountId && (
                <button
                  type="button"
                  onClick={() => {
                    setAccount(accountBlank);
                    setAccountId("");
                  }}
                >
                  Cancel account edit
                </button>
              )}
            </div>
          </form>
        </section>
        <section>
          <h2 id="instrument-settings" tabIndex={-1}>{instrumentId ? "Edit instrument" : "New instrument"}</h2>
          <form
            aria-busy={busy}
            className="stack-form"
            onSubmit={(e) => {
              e.preventDefault();
              void save("instruments");
            }}
          >
            <fieldset className="form-group"><legend>Instrument identity</legend>
            <label>
              Instrument name
              <input
                required
                value={instrument.name}
                onChange={(e) =>
                  setInstrument({ ...instrument, name: e.target.value })
                }
              />
            </label>
            <label>
              ISIN
              <input
                value={instrument.isin}
                placeholder="Optional"
                onChange={(e) =>
                  setInstrument({ ...instrument, isin: e.target.value })
                }
              />
            </label>
            <label>Market<input value={instrument.market} placeholder="Optional" onChange={e => setInstrument({ ...instrument, market: e.target.value })} /></label>
            </fieldset>
            <fieldset className="form-group"><legend>Broker defaults</legend>
            <label>
              Default broker
              <select
                aria-describedby="broker-default-help"
                value={instrument.defaultBrokerId}
                onChange={(e) => setInstrument({ ...instrument, defaultBrokerId: e.target.value })}
              >
                <option value="">Not assigned</option>
                {accounts.filter((a) => a.kind === "broker").map((a) => (
                  <option value={a.id} key={a.id}>{a.name}</option>
                ))}
              </select>
            </label>
            <p className="field-help" id="broker-default-help">
              Selecting this instrument for a new transaction preselects its broker.
              You can choose another account for each transaction.
            </p>
            </fieldset>
            <fieldset className="form-group"><legend>Classification</legend>
            <label>
              Asset type
              <select
                value={instrument.assetType}
                onChange={(e) => {
                  const assetType = e.target.value as AssetType;
                  const allowed = exposuresByAssetType[assetType];
                  setInstrument({
                    ...instrument,
                    assetType,
                    exposure: allowed.includes(instrument.exposure) ? instrument.exposure : allowed[0],
                  });
                }}
              >
                {assetTypes.map((type) => (
                  <option value={type} key={type}>
                    {type === "etf"
                      ? "ETF"
                      : type[0].toUpperCase() + type.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Exposure
              <select
                aria-describedby="exposure-help"
                value={instrument.exposure}
                onChange={(e) => setInstrument({ ...instrument, exposure: e.target.value as Exposure })}
              >
                {exposuresByAssetType[instrument.assetType].map((value) => (
                  <option value={value} key={value}>{exposureLabels[value]}</option>
                ))}
              </select>
            </label>
            <p className="field-help" id="exposure-help">
              Exposure describes what the instrument invests in. Choices depend
              on its asset type; this does not assign a tax treatment.
            </p>
            </fieldset>
            <fieldset className="form-group"><legend>Quotation</legend>
            <label>
              Quotation convention
              <select
                aria-describedby="quotation-help"
                value={instrument.quotation}
                onChange={(e) =>
                  setInstrument({ ...instrument, quotation: e.target.value, eodhdQuotationConfirmed: false })
                }
              >
                <option value="per-unit">EUR per unit</option>
                <option value="percentage">Percentage of nominal</option>
              </select>
            </label>
            <p className="field-help" id="quotation-help">
              Quotation convention is fixed once transactions or prices depend
              on it.
            </p>
            </fieldset>
            <details className="form-disclosure">
              <summary>EODHD provider · {instrument.eodhdTicker && instrument.eodhdExchange ? `${instrument.eodhdTicker}.${instrument.eodhdExchange}` : "Optional automatic pricing"}</summary>
              <div className="form-group">
                <p className="field-help" id="provider-help">Set the ticker and exchange for automatic closing prices. Confirm the listing uses the quotation convention above.</p>
                {([ ["eodhdTicker", "EODHD ticker"], ["eodhdExchange", "EODHD exchange"] ] as const).map(([field, label]) => (
                  <label key={field}>{label}<input aria-describedby="provider-help" value={instrument[field]} onChange={e => setInstrument({ ...instrument, [field]: e.target.value, eodhdQuotationConfirmed: false })} /></label>
                ))}
                <label className="checkbox"><input type="checkbox" checked={instrument.eodhdQuotationConfirmed} onChange={e => setInstrument({ ...instrument, eodhdQuotationConfirmed: e.target.checked })} /> I confirm the EODHD listing uses this instrument’s quotation convention</label>
              </div>
            </details>
            <div className="form-actions">
              <button className="primary" disabled={busy}>
                Save instrument
              </button>
              {instrumentId && (
                <button
                  type="button"
                  onClick={() => {
                    setInstrument(instrumentBlank);
                    setInstrumentId("");
                  }}
                >
                  Cancel instrument edit
                </button>
              )}
            </div>
          </form>
        </section>
      </div>
      <p className="field-help">Observations are stale when older than {staleDays} calendar days.</p>
      {observationError && <p role="alert" className="error-list">Could not load latest observation dates. Reopen this page to retry.</p>}
      <h2>Accounts</h2>
      {accounts.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Institution</th>
                <th>Kind</th>
                <th>Holds cash</th>
                <th>Tracking dates</th>
                <th>Latest snapshot</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td>
                    {a.name}
                    <details className="record-details"><summary>CSV ID</summary><code>{a.id}</code></details>
                  </td>
                  <td>{a.institution}</td>
                  <td>{a.kind}</td>
                  <td>{a.holdsCash ? "Yes" : "No"}</td>
                  <td>
                    {a.trackingStart
                      ? displayDate(a.trackingStart)
                      : "Open start"}{" "}
                    – {a.trackingEnd ? displayDate(a.trackingEnd) : "Open end"}
                  </td>
                  <td>{a.holdsCash ? observationDate(observations?.snapshots[a.id], "No snapshot") : "Not applicable"}</td>
                  <td>
                    <div className="row-actions">
                      <button
                        onClick={() => {
                          const { id, ...fields } = a;
                          setAccountId(id);
                          setAccount({
                            ...fields,
                            trackingStart: a.trackingStart
                              ? displayDate(a.trackingStart)
                              : "",
                            trackingEnd: a.trackingEnd
                              ? displayDate(a.trackingEnd)
                              : "",
                          });
                        }}
                      >
                        Edit account
                      </button>
                      <button onClick={() => void remove("accounts", a.id)}>
                        Delete account
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">Add your first bank or broker account above.</p>
      )}
      <h2>Instruments</h2>
      {instruments.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Name / ISIN</th>
                <th>Ticker</th>
                <th>Exchange</th>
                <th>Type</th>
                <th>Exposure</th>
                <th>Default broker</th>
                <th>Quotation</th>
                <th>Latest price</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {instruments.map((i) => (
                <tr key={i.id}>
                  <td>
                    {i.name}
                    <small>{i.isin || "No ISIN"}</small>
                    <details className="record-details"><summary>CSV ID</summary><code>{i.id}</code></details>
                  </td>
                  <td>{i.eodhdTicker || "Not set"}</td>
                  <td>{i.eodhdExchange || "Not set"}</td>
                  <td>{i.assetType}</td>
                  <td>{exposureLabels[i.exposure]}</td>
                  <td>{accounts.find((a) => a.id === i.defaultBrokerId)?.name ?? "Not assigned"}</td>
                  <td>{i.quotation}</td>
                  <td>{observationDate(observations?.prices[i.id], "No price")}</td>
                  <td>
                    <div className="row-actions">
                      <button
                        onClick={() => {
                          const { id, ...fields } = i;
                          setInstrumentId(id);
                          setInstrument({ ...fields, isin: i.isin ?? "", defaultBrokerId: i.defaultBrokerId ?? "", market: i.market ?? "", eodhdTicker: i.eodhdTicker ?? "", eodhdExchange: i.eodhdExchange ?? "" });
                        }}
                      >
                        Edit instrument
                      </button>
                      <button onClick={() => void remove("instruments", i.id)}>
                        Delete instrument
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">Add an ETF, bond, stock, certificate or fund above.</p>
      )}
    </section>
  );
}
