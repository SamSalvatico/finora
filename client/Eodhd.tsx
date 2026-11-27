import { useEffect, useRef, useState } from "react";
import type { Instrument } from "../shared/contracts.ts";
import { request, write, RequestError } from "./api.ts";

type Lookup = { instrumentId:string; status:string; quote?:string; message?:string };
type Row = { instrumentId:string; name:string; ticker:string; exchange:string; date:string; quote:string; existing:string|null; action:string; quotation:string };
type Review = { rows:Row[]; token:string };
export function Eodhd({instruments,onSaved}:{instruments:Instrument[];onSaved:()=>void}) {
 const saveAttempt = useRef<{key:string;id:string;token:string}|null>(null);
 const [date,setDate] = useState(() => { const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1); return yesterday.toLocaleDateString("en-CA"); });
 const [ids,setIds] = useState<string[]>([]), [selected,setSelected] = useState<string[]>([]), [results,setResults] = useState<Lookup[]>([]), [review,setReview] = useState<Review|null>(null), [message,setMessage] = useState(""), [configured,setConfigured] = useState(false), [busy,setBusy] = useState(false);
 const eligible = instruments.filter(i => i.eodhdTicker && i.eodhdExchange);
 useEffect(() => { request<{configured:boolean}>("/api/eodhd/status").then(v=>setConfigured(v.configured)).catch(e=>setMessage(e.message)); }, []);
 const toggle = (value:string, values:string[], setter:(v:string[])=>void) => setter(values.includes(value) ? values.filter(x=>x!==value) : [...values,value]);
 async function fetchSelected() {
  setBusy(true); setMessage(""); setReview(null); setSelected([]);
  try {
   const rows = await write<Lookup[]>("/api/eodhd/fetch",{date,ids}); setResults(rows);
   const successes = rows.filter(r=>r.status === "success" || r.status === "reused").map(r=>r.instrumentId);
   if (successes.length) { const preview = await write<Review>("/api/eodhd/review",{date,ids:successes}); setReview(preview); setSelected(preview.rows.filter(r=>r.action === "create").map(r=>r.instrumentId)); }
  } catch(e) { setMessage((e as Error).message); } finally { setBusy(false); }
 }
 async function save() {
  setBusy(true); setMessage("");
  try {
   const selectionKey = JSON.stringify([date,selected]);
   if (saveAttempt.current?.key === selectionKey) {
    const result = await write<{saved:number}>("/api/eodhd/commit",{date,ids:selected,token:saveAttempt.current.token,saveId:saveAttempt.current.id});
    saveAttempt.current = null; setMessage(`Saved ${result.saved} price observations.`); setSelected([]); onSaved(); return;
   }
   const fresh = await write<Review>("/api/eodhd/review",{date,ids:selected});
   const shown = selected.map(id => review!.rows.find(row=>row.instrumentId === id));
   if (JSON.stringify(fresh.rows) !== JSON.stringify(shown)) { setReview(fresh); setSelected([]); setMessage("Prices or instrument details changed. Review the updated values before saving."); return; }
   saveAttempt.current = {key:selectionKey,id:crypto.randomUUID(),token:fresh.token};
   const result = await write<{saved:number}>("/api/eodhd/commit",{date,ids:selected,token:fresh.token,saveId:saveAttempt.current.id});
   saveAttempt.current = null;
   setMessage(`Saved ${result.saved} price observations.`); setSelected([]); onSaved();
  } catch(e) { if (!(e instanceof RequestError) || e.code !== "network") saveAttempt.current = null; setMessage((e as Error).message); } finally { setBusy(false); }
 }
 return <section><h1>Fetch prices</h1><p>Retrieve daily closing prices for the selected date and review them before saving.</p>
 {!configured && <p role="alert">EODHD API key is not configured.</p>}
 <label>Price date <input disabled={busy} type="date" value={date} max={new Date().toLocaleDateString("en-CA")} onChange={e=>{setDate(e.target.value);setResults([]);setReview(null);setSelected([]);}} /></label>
 <div className="form-actions"><button disabled={busy} type="button" onClick={()=>setIds(eligible.map(i=>i.id))}>Select all</button><button disabled={busy} type="button" onClick={()=>setIds([])}>Deselect all</button></div>
 {eligible.length ? <ul>{eligible.map(i=><li key={i.id}><label><input disabled={busy} type="checkbox" checked={ids.includes(i.id)} onChange={()=>toggle(i.id,ids,setIds)} /> {i.name} ({i.eodhdTicker}.{i.eodhdExchange})</label></li>)}</ul> : <p>No instruments have an EODHD ticker and exchange.</p>}
 <button disabled={busy || !configured || !ids.length || !date} onClick={()=>void fetchSelected()}>Fetch prices</button>
 {results.length > 0 && <><h2>Preview</h2><div className="table-scroll"><table><thead><tr><th>Instrument</th><th>Result</th><th>Existing price</th><th>Fetched price</th><th>Save</th></tr></thead><tbody>{results.map(r=>{const row=review?.rows.find(x=>x.instrumentId===r.instrumentId);const instrument=instruments.find(i=>i.id===r.instrumentId);return <tr key={r.instrumentId}><td>{instrument?.name} ({instrument?.eodhdTicker}.{instrument?.eodhdExchange})</td><td>{r.message ?? (row ? `${r.status}: ${row.action}` : r.status)}</td><td>{row?.existing ?? "—"}</td><td>{row?.quote ?? "—"}</td><td>{row && row.action !== "skip" && <label><input disabled={busy} type="checkbox" checked={selected.includes(row.instrumentId)} onChange={()=>toggle(row.instrumentId,selected,setSelected)} /> {row.action === "replace" ? "Replace existing price" : "Save price"}</label>}</td></tr>;})}</tbody></table></div><button disabled={busy || !selected.length} onClick={()=>void save()}>Save selected prices</button></>}
 <p role="status">{message}</p></section>;
}
