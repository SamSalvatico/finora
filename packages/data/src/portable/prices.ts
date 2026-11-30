import { datasetGeneration } from './backups.ts';
import type { Database } from "../database.ts";
import { sha256 } from "./crypto.ts";
import { Decimal } from "@financial-life/domain/finance";
import { DomainError } from "@financial-life/domain/contracts";
import { parseDate } from "@financial-life/domain/input";
import { listRecords } from "./records.ts";
import { isAutomaticPriceDateAllowed } from "@financial-life/domain/eodhd-spacing";

type Provider = (ticker: string, exchange: string, date: string) => Promise<{ date: string; quote: string }>;
type Cached = { instrument_id: string; ticker: string; exchange: string; date: string; quote: string };
export type FetchRow = { instrumentId: string; status: "success" | "reused" | "blocked" | "failed"; quote?: string; message?: string; referenceDate?: string };
const locks = new WeakMap<Database, Promise<void>>();
export async function fetchPrices(db: Database, ids: string[], date: string, gap: number, provider: Provider): Promise<FetchRow[]> {
 parseDate(date, true);
 if (date > new Date().toLocaleDateString("en-CA")) throw new DomainError("Future dates are not allowed");
 if (!Number.isSafeInteger(gap) || gap < 0) throw new DomainError("Invalid price date spacing configuration");
 const generation = datasetGeneration(db), instruments = listRecords(db,"instruments");
 const previous = locks.get(db) ?? Promise.resolve(); let release!: () => void;
 const next = new Promise<void>(resolve => { release = resolve; }); locks.set(db, next);
 await previous;
 try {
  if (datasetGeneration(db) !== generation) throw new DomainError("Dataset replaced; fetch again",409);
  const rows: FetchRow[] = [];
  const providerRequests = new Map<string, Promise<{date:string;quote:string}>>();
  for (const id of [...new Set(ids)]) {
   if (datasetGeneration(db) !== generation) { rows.push({instrumentId:id,status:"failed",message:"Dataset replaced; fetch again"}); continue; }
   const instrument = instruments.find(x => x.id === id);
   const currentListing = listRecords(db,"instruments").find(x => x.id === id);
   if (instrument && (!currentListing || currentListing.eodhdTicker !== instrument.eodhdTicker || currentListing.eodhdExchange !== instrument.eodhdExchange || currentListing.quotation !== instrument.quotation || !currentListing.eodhdQuotationConfirmed)) { rows.push({instrumentId:id,status:"failed",message:"Instrument configuration changed; fetch again"}); continue; }
   if (!instrument?.eodhdTicker || !instrument.eodhdExchange) { rows.push({instrumentId:id,status:"failed",message:"Ticker and exchange are required"}); continue; }
   if (!instrument.eodhdQuotationConfirmed) { rows.push({instrumentId:id,status:"failed",message:"Confirm the listing quotation convention in instrument settings"}); continue; }
   const saved = db.prepare("SELECT * FROM eodhd_results WHERE instrument_id=?").get(id) as Cached | undefined;
   if (saved && saved.ticker === instrument.eodhdTicker && saved.exchange === instrument.eodhdExchange && saved.date === date) { rows.push({instrumentId:id,status:"reused",quote:saved.quote}); continue; }
   if (saved && !isAutomaticPriceDateAllowed(date,saved.date,gap)) { rows.push({instrumentId:id,status:"blocked",referenceDate:saved.date,message:`The last successful price date is ${saved.date}; dates must be at least ${gap} days apart. You can enter a price manually.`}); continue; }
   try {
    const listingKey = JSON.stringify([instrument.eodhdTicker,instrument.eodhdExchange]);
    let request = providerRequests.get(listingKey);
    if (!request) { request = provider(instrument.eodhdTicker,instrument.eodhdExchange,date); providerRequests.set(listingKey,request); }
    const value = await request;
    if (datasetGeneration(db) !== generation) throw new Error("Dataset replaced; fetch again");
    if (value.date !== date || !new Decimal(value.quote).isFinite() || new Decimal(value.quote).isNegative()) throw new Error("No valid price for the requested date");
    const current = listRecords(db,"instruments").find(x => x.id === id);
    if (!current || current.eodhdTicker !== instrument.eodhdTicker || current.eodhdExchange !== instrument.eodhdExchange || current.quotation !== instrument.quotation || !current.eodhdQuotationConfirmed) throw new Error("Instrument configuration changed; fetch again");
    db.prepare("INSERT INTO eodhd_results VALUES(?,?,?,?,?) ON CONFLICT(instrument_id) DO UPDATE SET ticker=excluded.ticker,exchange=excluded.exchange,date=excluded.date,quote=excluded.quote").run(id,instrument.eodhdTicker,instrument.eodhdExchange,date,value.quote);
    rows.push({instrumentId:id,status:"success",quote:value.quote});
   } catch (e) { rows.push({instrumentId:id,status:"failed",message:(e as Error).message}); }
  }
  return rows;
 } finally { release(); if (locks.get(db) === next) locks.delete(db); }
}
const hash = (v: unknown) => sha256(JSON.stringify(v));
export function reviewPrices(db: Database, date: string, ids: string[]) {
 const instruments = listRecords(db,"instruments"), prices = listRecords(db,"prices");
 const rows = [...new Set(ids)].map(id => {
  const instrument = instruments.find(i => i.id === id);
  const result = db.prepare("SELECT * FROM eodhd_results WHERE instrument_id=? AND date=?").get(id,date) as Cached | undefined;
  const existing = prices.find(p => p.instrumentId === id && p.date === date)?.quote ?? null;
  if (!instrument || !instrument.eodhdQuotationConfirmed || !result || result.ticker !== instrument.eodhdTicker || result.exchange !== instrument.eodhdExchange) return null;
  const action = existing === null ? "create" : new Decimal(existing).eq(result.quote) ? "skip" : "replace";
  return {instrumentId:id, name:instrument.name, ticker:result.ticker, exchange:result.exchange, date, quote:result.quote, existing, action, quotation:instrument.quotation};
 }).filter(x => x !== null);
 return {rows, token:hash([datasetGeneration(db),rows])};
}
export function commitPrices(db: Database, date: string, ids: string[], token: string, saveId: string) {
 const fingerprint = hash([date,ids,token]);
 return db.transaction(() => {
  const receipt = db.prepare("SELECT fingerprint,result FROM eodhd_receipts WHERE id=?").get(saveId) as {fingerprint:string;result:string}|undefined;
  if (receipt) { if(receipt.fingerprint !== fingerprint) throw new DomainError("Save ID already used",409); return JSON.parse(receipt.result); }
  const review = reviewPrices(db,date,ids);
  if (review.rows.length !== new Set(ids).size || review.token !== token) throw new DomainError("Prices or instrument configuration changed; review again",409);
  const insert = db.prepare("INSERT INTO prices(instrument_id,date,quote) VALUES(?,?,?) ON CONFLICT(instrument_id,date) DO UPDATE SET quote=excluded.quote");
  for (const row of review.rows) if (row.action !== "skip") insert.run(row.instrumentId,date,row.quote);
  const result = {saved:review.rows.filter(row => row.action !== "skip").length};
  db.prepare("INSERT INTO eodhd_receipts VALUES(?,?,?)").run(saveId,fingerprint,JSON.stringify(result)); return result;
 }).immediate();
}

export async function eodhdProvider(key: string, ticker: string, exchange: string, date: string): Promise<{date:string;quote:string}> {
 if (!key) throw new Error("EODHD API key is not configured");
 const get = async (path: string, params: Record<string,string>) => {
  const url = new URL(`https://eodhd.com/api/${path}`);
  for (const [k,v] of Object.entries({...params,fmt:"json",api_token:key})) url.searchParams.set(k,v);
  let response: Response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(),15000);
  try {
    try { response = await fetch(url,{signal:controller.signal}); } catch { throw new Error("EODHD could not be reached"); }
    if (!response.ok) throw new Error(`EODHD request failed (HTTP ${response.status})`);
    try { return await response.json(); } catch { throw new Error(controller.signal.aborted?"EODHD could not be reached":"EODHD returned invalid data"); }
  } finally { clearTimeout(timeout); }
 };
 const listing = await get(`exchange-symbol-list/${encodeURIComponent(exchange)}`,{symbols:ticker});
 const item = Array.isArray(listing) ? listing.find((x: any) => typeof x.Code === "string" && x.Code.toUpperCase() === ticker.toUpperCase()) : undefined;
 if (!item || item.Currency !== "EUR") throw new Error("Listing currency could not be verified as EUR");
 const data = await get(`eod/${encodeURIComponent(ticker)}.${encodeURIComponent(exchange)}`,{from:date,to:date,period:"d"});
 const bar = Array.isArray(data) ? data.find((x:any) => x.date === date) : undefined;
 if (!bar || typeof bar.close !== "number" || !Number.isFinite(bar.close)) throw new Error("No closing price available for the selected date");
 return {date,quote:String(bar.close)};
}
