import { useFinancialReadOnly } from "./financial-access.tsx";
import { useDesktop } from "./useDesktop.ts";
import { DateInput } from "./DateInput.tsx";
import { useEffect, useRef, useState } from "react";
import { assetTypes, exposureLabels, exposuresByAssetType } from "@financial-life/domain/contracts";
import type { Account, Instrument, AssetType, Exposure, Price, CashSnapshot, Transaction } from "@financial-life/domain/contracts";
import { displayDate, parseDate, parseDecimal } from "@financial-life/domain/input";
import { useSaleTaxRates } from "./SaleTaxRates.tsx";
import { fullySoldInstruments, isStale, latestDates, staleAfterDays } from "@financial-life/domain/freshness";
import { request, write } from "./api.ts";
import { useRecordEditor } from "./useRecordEditor.ts";
import { accountTable, instrumentTable } from "./metadata-tables.ts";
import { TableControls, SortHeader, useTableView } from "./TableControls.tsx";
import { queryRows } from "./table-query.ts";
const staleDays = staleAfterDays(import.meta.env.VITE_STALE_AFTER_DAYS);
export function Metadata({
  accounts,
  instruments,
  onSaved,
  onPendingChange,
  revision,
  active,
  loaded,
}: {
  accounts: Account[];
  instruments: Instrument[];
  onSaved: () => void;
  onPendingChange?: (pending: boolean) => void;
  revision: number;
  active: boolean;
  loaded: boolean;
}) {
 const readOnly=useFinancialReadOnly();
  const desktop = useDesktop();
  const today = new Date().toLocaleDateString("en-CA");
  const [observations, setObservations] = useState<{
    snapshots: Record<string, string>;
    prices: Record<string, string>;
    fullySold: Set<string>;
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
      request<Transaction[]>("/api/transactions?to=" + today),
    ]).then(([snapshots, prices, transactions]) => {
      if (live) setObservations({
        snapshots: latestDates(snapshots, row => row.accountId),
        prices: latestDates(prices, row => row.instrumentId),
        fullySold: fullySoldInstruments(transactions, today),
      });
    }).catch(() => {
      if (live) setObservationError(true);
    });
    return () => { live = false; };
  }, [active, revision, today]);
  function observationDate(date: string | undefined, missing: string, showStale = true) {
    if (observationError) return "Unavailable";
    if (!observations) return "Loading…";
    if (!date) return missing;
    return <div className="observation-date">
      <time dateTime={date}>{displayDate(date)}</time>
      {showStale && isStale(date, staleDays) && <span className="stale-badge">Stale</span>}
    </div>;
  }
  const observationContext = { loading: !observations, failed: observationError, snapshots: observations?.snapshots ?? {}, prices: observations?.prices ?? {} };
  const accountDefinition = accountTable(accounts, observationContext);
  const instrumentDefinition = instrumentTable(instruments, accounts, observationContext);
  const accountView = useTableView(accountDefinition, accounts);
  const instrumentView = useTableView(instrumentDefinition, instruments);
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
    saleTaxRateOverride: "",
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
  const savedInstrumentRate = useRef("");
  const accountEditor = useRecordEditor({ ready: active && loaded, empty: !accounts.length });
  const instrumentEditor = useRecordEditor({ ready: active && loaded, empty: !instruments.length });
  const { rates, loadError: ratesUnavailable } = useSaleTaxRates(active && instrumentEditor.isOpen, revision);
  const inheritedRate = rates?.[instrument.assetType];
  function cancel(kind: "accounts" | "instruments") {
    if (saving.current) return;
    if (kind === "accounts") {
      setAccount(accountBlank);
      setAccountId("");
      accountEditor.close();
    } else {
      setInstrument(instrumentBlank);
      setInstrumentId("");
      savedInstrumentRate.current = "";
      instrumentEditor.close();
    }
    setError("");
  }
  async function save(kind: "accounts" | "instruments", addAnother = false) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    onPendingChange?.(true);
    setError("");
    setStatus("");
    try {
      const id = kind === "accounts" ? accountId : instrumentId;
      const { saleTaxRateOverride, ...instrumentFields } = instrument;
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
          : {
              ...instrumentFields,
              isin: instrument.isin || null,
              defaultBrokerId: instrument.defaultBrokerId || null,
              market: instrument.market || null,
              eodhdTicker: instrument.eodhdTicker || null,
              eodhdExchange: instrument.eodhdExchange || null,
              ...(saleTaxRateOverride !== savedInstrumentRate.current
                ? { saleTaxRateOverride: saleTaxRateOverride.trim() ? parseDecimal(saleTaxRateOverride) : null }
                : {}),
            };
      const saved = await write<Account | Instrument>(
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
        savedInstrumentRate.current = "";
      }
      const hidden = kind === "accounts"
        ? !queryRows([saved as Account], accountDefinition, accountView.state).length
        : !queryRows([saved as Instrument], instrumentDefinition, instrumentView.state).length;
      setStatus(hidden ? "Saved. This record is hidden by the table filters." : "Saved " + (kind === "accounts" ? "account" : "instrument"));
      const editor = kind === "accounts" ? accountEditor : instrumentEditor;
      if (addAnother) editor.show();
      else editor.close(hidden);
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
      <p className="field-help">Observations are stale when older than {staleDays} calendar days.</p>
      {observationError && <p role="alert" className="error-list">Could not load latest observation dates. Reopen this page to retry.</p>}
      <section aria-label="Accounts">
        <div className="record-heading">
          <h2>Accounts</h2>
          <button disabled={readOnly} ref={accountEditor.toggleRef} type="button" aria-expanded={accountEditor.isOpen} aria-controls="account-editor"
            onClick={(e) => accountEditor.isOpen ? accountEditor.close() : accountEditor.show(e.currentTarget)}>
            {accountEditor.isOpen ? "Hide account form" : "Add account"}
          </button>
        </div>
        <div ref={accountEditor.panelRef} id="account-editor" hidden={!accountEditor.isOpen} className="record-editor">
          <h3>{accountId ? "Edit account" : "New account"}</h3>
          <form
            aria-label="Account form"
            aria-busy={busy}
            onKeyDown={(e) => { if (e.key === "Escape") cancel("accounts"); }}
            className="stack-form"
            onSubmit={(e) => {
              e.preventDefault();
              void save("accounts", (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "another");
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
              <DateInput label="Tracking start" value={account.trackingStart} placeholder="Optional"
                onChange={value => setAccount({ ...account, trackingStart: value })} />
            </label>
            <label className="field-date">
              Tracking end
              <DateInput label="Tracking end" value={account.trackingEnd} placeholder="Optional"
                onChange={value => setAccount({ ...account, trackingEnd: value })} />
            </label>
            <div className="form-actions">
              <button className="primary" disabled={readOnly || busy}>
                Save account
              </button>
              <button disabled={readOnly || busy} type="submit" value="another">Save and add another account</button>
              <button type="button" onClick={() => cancel("accounts")}>
                {accountId ? "Cancel account edit" : "Cancel account"}
              </button>
            </div>
          </form>
        </div>
      {loaded && <TableControls definition={accountDefinition} view={accountView} />}
      {accounts.length ? (
        <div className="table-scroll">
          <table aria-label="Accounts">
            <thead>
              <tr>
                <SortHeader field={accountDefinition.fields.find(field => field.id === "name")!} view={accountView}>Name</SortHeader>
                <SortHeader field={accountDefinition.fields.find(field => field.id === "institution")!} view={accountView}>Institution</SortHeader>
                <SortHeader field={accountDefinition.fields.find(field => field.id === "kind")!} view={accountView}>Kind</SortHeader>
                <SortHeader field={accountDefinition.fields.find(field => field.id === "holdsCash")!} view={accountView}>Holds cash</SortHeader>
                <SortHeader field={accountDefinition.fields.find(field => field.id === "trackingStart")!} view={accountView}>Tracking dates</SortHeader>
                <SortHeader field={accountDefinition.fields.find(field => field.id === "latestSnapshot")!} view={accountView}>Latest snapshot</SortHeader>
                <th className="row-action-cell">Actions</th>
              </tr>
            </thead>
            <tbody>
              {accountView.rows.map((a) => (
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
                  <td>{a.holdsCash ? observationDate(observations?.snapshots[a.id], "No snapshot", !a.trackingEnd || a.trackingEnd > today) : "Not applicable"}</td>
                  <td className="row-action-cell">
                    <div className="row-actions">
                      <button
                        onClick={(e) => {
                          accountEditor.show(e.currentTarget);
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
                      <button disabled={readOnly} onClick={() => void remove("accounts", a.id)}>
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
        <p className="empty">Use Add account to record your first bank or broker account.</p>
      )}
      </section>
      <section aria-label="Instruments">
        <div className="record-heading">
          <h2 id="instrument-settings" tabIndex={-1} onFocus={() => instrumentEditor.reveal()}>Instruments</h2>
          <button disabled={readOnly} ref={instrumentEditor.toggleRef} type="button" aria-expanded={instrumentEditor.isOpen} aria-controls="instrument-editor"
            onClick={(e) => instrumentEditor.isOpen ? instrumentEditor.close() : instrumentEditor.show(e.currentTarget)}>
            {instrumentEditor.isOpen ? "Hide instrument form" : "Add instrument"}
          </button>
        </div>
        <div ref={instrumentEditor.panelRef} id="instrument-editor" hidden={!instrumentEditor.isOpen} className="record-editor">
          <h3>{instrumentId ? "Edit instrument" : "New instrument"}</h3>
          <form
            aria-label="Instrument form"
            aria-busy={busy}
            onKeyDown={(e) => { if (e.key === "Escape") cancel("instruments"); }}
            className="stack-form"
            onSubmit={(e) => {
              e.preventDefault();
              void save("instruments", (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "another");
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
            <fieldset className="form-group"><legend>Sale tax</legend>
              <label>
                Sale tax rate override (%)
                <input inputMode="decimal" aria-describedby="instrument-sale-tax-default" value={instrument.saleTaxRateOverride}
                  onChange={event => setInstrument({ ...instrument, saleTaxRateOverride: event.target.value })} />
              </label>
              <p className="field-help" id="instrument-sale-tax-default">
                {ratesUnavailable ? "Could not load the asset type default." : !rates ? "Loading the asset type default…" : inheritedRate === undefined ? "The asset type has no default rate." : `The asset type default is ${inheritedRate}%.`}
                {" Leave blank to use the default."}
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
              <button className="primary" disabled={readOnly || busy}>
                Save instrument
              </button>
              <button disabled={readOnly || busy} type="submit" value="another">Save and add another instrument</button>
              <button type="button" onClick={() => cancel("instruments")}>
                {instrumentId ? "Cancel instrument edit" : "Cancel instrument"}
              </button>
            </div>
          </form>
        </div>
      {loaded && <TableControls definition={instrumentDefinition} view={instrumentView} />}
      {instruments.length ? (
        <div className="table-scroll">
          <table aria-label="Instruments">
            <thead>
              <tr>
                <SortHeader field={instrumentDefinition.fields.find(field => field.id === "name")!} view={instrumentView}>Name / ISIN</SortHeader>
                <SortHeader field={instrumentDefinition.fields.find(field => field.id === "eodhdTicker")!} view={instrumentView}>Ticker</SortHeader>
                <SortHeader field={instrumentDefinition.fields.find(field => field.id === "eodhdExchange")!} view={instrumentView}>Exchange</SortHeader>
                <SortHeader field={instrumentDefinition.fields.find(field => field.id === "assetType")!} view={instrumentView}>Type</SortHeader>
                <SortHeader field={instrumentDefinition.fields.find(field => field.id === "exposure")!} view={instrumentView}>Exposure</SortHeader>
                <SortHeader field={instrumentDefinition.fields.find(field => field.id === "defaultBrokerId")!} view={instrumentView}>Default broker</SortHeader>
                <SortHeader field={instrumentDefinition.fields.find(field => field.id === "quotation")!} view={instrumentView}>Quotation</SortHeader>
                <SortHeader field={instrumentDefinition.fields.find(field => field.id === "latestPrice")!} view={instrumentView}>Latest price</SortHeader>
                <th className="row-action-cell">Actions</th>
              </tr>
            </thead>
            <tbody>
              {instrumentView.rows.map((i) => (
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
                  <td>{i.quotation === "percentage" ? "Percentage of nominal" : "EUR per unit"}</td>
                  <td>{observationDate(observations?.prices[i.id], "No price", !observations?.fullySold.has(i.id))}</td>
                  <td className="row-action-cell">
                    <div className="row-actions">
                      <button disabled={readOnly} aria-label="Edit instrument"
                        onClick={(e) => {
                          instrumentEditor.show(e.currentTarget);
                          const { id, ...fields } = i;
                          setInstrumentId(id);
                          savedInstrumentRate.current = i.saleTaxRateOverride ?? "";
                          setInstrument({ ...fields, saleTaxRateOverride: savedInstrumentRate.current, isin: i.isin ?? "", defaultBrokerId: i.defaultBrokerId ?? "", market: i.market ?? "", eodhdTicker: i.eodhdTicker ?? "", eodhdExchange: i.eodhdExchange ?? "" });
                        }}
                      >
                        {desktop ? "Edit" : "Edit instrument"}
                      </button>
                      <button disabled={readOnly} aria-label="Delete instrument" onClick={() => void remove("instruments", i.id)}>
                        {desktop ? "Delete" : "Delete instrument"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">Use Add instrument to record an ETF, bond, stock, certificate or fund.</p>
      )}
      </section>
    </section>
  );
}
