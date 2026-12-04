import { useFinancialReadOnly } from "./financial-access.tsx";
import { useDesktop } from "./useDesktop.ts";
import { useEffect, useRef, useState } from "react";
import { csvTemplate, importFormats } from "@financial-life/domain/imports";
import type { ImportKind, ImportChoices, ImportPreview, ImportCommitRequest, ImportResult } from "@financial-life/domain/imports";
import { displayDate } from "@financial-life/domain/input";
import { RequestError, write, displayField } from "./api.ts";

export function Import({ onSaved, onPendingChange }: { onSaved: () => void; onPendingChange?: (pending: boolean) => void }) {
 const readOnly=useFinancialReadOnly();
 const [kind, setKind] = useState<ImportKind>("accounts"), [csv, setCsv] = useState(""), [loaded, setLoaded] = useState(false), [fileName, setFileName] = useState(""), [preview, setPreview] = useState<ImportPreview | null>(null), [choices, setChoices] = useState<ImportChoices>({}), [busy, setBusy] = useState(false), [error, setError] = useState(""), [status, setStatus] = useState("");
 const [instrumentTaxMode, setInstrumentTaxMode] = useState<"default" | "manual">("default");
 const source = { kind, csv, ...(kind === "instruments" ? { instrumentTaxMode } : {}) };
 const generation = useRef(0), saving = useRef(false), frozen = useRef<ImportCommitRequest | null>(null), identity = useRef(crypto.randomUUID()), fileInput = useRef<HTMLInputElement>(null);
 const alertRef = useRef<HTMLDivElement>(null);
 useEffect(() => { if (error || preview?.errors.length) alertRef.current?.focus(); }, [error, preview]);
 const desktop = useDesktop();
 const format = importFormats[kind];
 function reset() { generation.current++; setBusy(false); setLoaded(false); setCsv(""); setFileName(""); setPreview(null); setChoices({}); setError(""); setStatus(""); frozen.current = null; identity.current = crypto.randomUUID(); if (fileInput.current) fileInput.current.value = ""; }
 async function upload(file?: File) {
  reset(); if (!file) return; const current = generation.current; setFileName(file.name);
  try { const text = await file.text(); if (generation.current === current) { setCsv(text); setLoaded(true); } }
  catch { if (generation.current === current) setError("Could not read this file. Select it again."); }
 }
 async function review(nextChoices = choices, refresh = false) {
  const current = ++generation.current; setBusy(true); setPreview(null); setError(""); setStatus("");
  try {
   let applicable = nextChoices;
   if (refresh && Object.keys(nextChoices).length) {
    const fresh = await write<ImportPreview>("/api/imports/preview", source);
    if (generation.current !== current) return;
    const keys = new Set(fresh.rows.map(row => row.duplicateKey).filter(Boolean));
    applicable = Object.fromEntries(Object.entries(nextChoices).filter(([key]) => keys.has(key))) as ImportChoices;
   }
   const result = await write<ImportPreview>("/api/imports/preview", { ...source, choices: applicable });
   if (generation.current !== current) return;
   setChoices(applicable); setPreview(result); frozen.current = null;
  } catch (e) { if (generation.current === current) setError((e as Error).message); }
  finally { if (generation.current === current) setBusy(false); }
 }
 async function save() {
  if (saving.current || (!frozen.current && !preview?.canSave)) return;
  const request = frozen.current ?? { ...source, choices, reviewToken: preview!.reviewToken, importId: identity.current };
  frozen.current = request; saving.current = true; setBusy(true); setError(""); onPendingChange?.(true);
  try {
   const result = await write<ImportResult>("/api/imports", request);
   reset(); setStatus(`Created ${result.created}, ${result.updated ? `updated ${result.updated}, ` : ""}skipped ${result.skipped}.`); onSaved();
  } catch (e) {
   if (e instanceof RequestError && e.code === "review_required") { frozen.current = null; setPreview(null); setError("The data changed. Preview again before saving."); }
   else setError((e as Error).message + " Retry save to safely repeat this request.");
  } finally { saving.current = false; setBusy(false); onPendingChange?.(false); }
 }
 function download() { const url = URL.createObjectURL(new Blob([csvTemplate(kind)], { type: "text/csv;charset=utf-8" })); const a = document.createElement("a"); a.href = url; a.download = `${kind}-template.csv`; a.click(); URL.revokeObjectURL(url); }
 const columnGuide = <>
  {!desktop && <h2>{format.label} column guide</h2>}
  <p>Use exact headers. Dates use YYYY-MM-DD; numbers use dot decimals without thousands separators. Blank currency means EUR.</p>
  {format.help.map(text => <p className="field-help" key={text}>{text}</p>)}
  <div className="table-scroll"><table aria-label="CSV column guide"><thead><tr><th>Column</th><th>Meaning</th><th>Required</th><th>Format</th><th>When blank</th><th>Example</th></tr></thead><tbody>{format.columns.map(column => <tr key={column.header}><td><code>{column.header}</code></td><td>{column.description}</td><td>{column.required ? "Required" : "Optional"}</td><td>{column.format}</td><td>{column.blank}</td><td>{column.example}</td></tr>)}</tbody></table></div>
 </>;
 return <section>
  <h1>Import</h1>
  <p>Import accounts and instruments first, then transactions, investment income, cash snapshots and prices. Each file can contain up to 300 data rows. Existing data is never overwritten.</p>
  <label className="field field-short">CSV type <select aria-label="CSV type" value={kind} onChange={e => { reset(); setKind(e.target.value as ImportKind); setInstrumentTaxMode("default"); }}>{(Object.keys(importFormats) as ImportKind[]).map(k => <option key={k} value={k}>{importFormats[k].label}</option>)}</select></label>
  {kind === "instruments" && <label className="field field-short">Tax treatment for new instruments
    <select value={instrumentTaxMode} disabled={readOnly || busy || !!frozen.current} onChange={event => {
      setInstrumentTaxMode(event.target.value === "manual" ? "manual" : "default");
      setPreview(null); setError(""); setStatus("");
    }}>
      <option value="default">Use shared tax defaults</option>
      <option value="manual">Set tax manually with a blank rate</option>
    </select>
  </label>}
  {!desktop && columnGuide}

  <div className="form-actions import-source"><button type="button" onClick={download}>Download template</button><label className="field">CSV file <input aria-describedby="csv-file-help" ref={fileInput} type="file" accept=".csv,text/csv" onChange={e => void upload(e.target.files?.[0])} /></label><button className={preview?.canSave ? undefined : "primary"} type="button" disabled={readOnly || !loaded || busy || !!frozen.current} onClick={() => void review(choices, true)}>Preview</button></div>
  <p className="field-help" id="csv-file-help">Choose a CSV file, preview its rows, then save the reviewed import.</p>
  {desktop && <details className="column-guide"><summary>{format.label} CSV column guide and formats</summary>{columnGuide}</details>}
  <p role="status" className={busy ? "loading" : "success"}>{busy ? (saving.current ? "Saving the reviewed import…" : "Preparing the import preview…") : status}</p>
  {fileName && <p className="field-help">Selected: {fileName}</p>}
  {error && <div ref={alertRef} role="alert" className="error-list" tabIndex={-1}>{error}</div>}
  {preview && <><h2>Review import</h2><p>{preview.created} to create, {preview.updated ? `${preview.updated} to update, ` : ""}{preview.skipped} to skip</p>
   {preview.created > 0 && preview.instrumentTaxEffectiveDate && <p className="field-help">
     New instruments use {preview.instrumentTaxMode === "manual" ? "manual tax with a blank rate" : "shared tax defaults"} from {displayDate(preview.instrumentTaxEffectiveDate)}.
   </p>}
   {preview.errors.length > 0 && <div ref={alertRef} role="alert" className="error-list" tabIndex={-1}>{preview.errors.map((e, i) => <p key={i}>{e.row ? `Row ${e.row}: ` : ""}{e.field ? `${e.field}: ` : ""}{e.message}</p>)}</div>}
   <div className="table-scroll"><table aria-label="Import preview"><thead><tr><th>Row</th><th>Values</th><th>Result</th><th>Duplicate decision</th></tr></thead><tbody>{preview.rows.map(row => <tr key={row.row}><td>{row.row}</td><td>{Object.entries(row.values).map(([key, value]) => <div key={key}><strong>{key}:</strong> {displayField(key, value) ?? ""}</div>)}</td><td>{row.disposition}{row.resolved?.account && <div>{preview.kind === "instruments" ? "Default broker" : "Account"}: {row.resolved.account.name}</div>}{row.resolved?.instrument && <div>Instrument: {row.resolved.instrument.name}</div>}</td><td>{row.duplicateKey && <label className="field">Row {row.row} decision <select value={choices[row.duplicateKey] ?? ""} disabled={busy || !!frozen.current} onChange={e => { const next = { ...choices }; if (e.target.value) next[row.duplicateKey!] = e.target.value as "keep" | "skip"; else delete next[row.duplicateKey!]; setChoices(next); void review(next); }}><option value="">Choose</option><option value="keep">Keep</option><option value="skip">Skip</option></select></label>}</td></tr>)}</tbody></table></div>
  </>}
  <div className="form-actions flush-actions"><button className={frozen.current || preview?.canSave ? "primary" : undefined} type="button" disabled={readOnly || busy || (!frozen.current && !preview?.canSave)} onClick={() => void save()}>{frozen.current ? "Retry save" : "Save import"}</button></div>
 </section>;
}
