import { test } from "node:test";
import assert from "node:assert/strict";
import { openDatabase } from "@financial-life/data/node/db";
import { createAuthenticatedApi } from "./helpers/authenticated-api.ts";

test("instrument pricing listing and descriptive market can be saved, edited and cleared together", async t => {
 const db = openDatabase(":memory:"), {app, inject} = await createAuthenticatedApi({db}); t.after(async () => { await app.close(); db.close(); });
 const call = (method: "POST" | "PATCH", url: string, payload: object) => inject({method,url,headers:{host:"localhost"},payload});
 const base = { name:"ETF",assetType:"etf",quotation:"per-unit" };
 assert.equal((await call("POST", "/api/instruments", {...base,eodhdTicker:"VWCE"})).statusCode, 422);
 const created = await call("POST", "/api/instruments", {...base,market:"Italian market",eodhdTicker:"VWCE",eodhdExchange:"MI"});
 assert.equal(created.statusCode,201);
 assert.equal(created.json().market,"Italian market");
 assert.equal(created.json().eodhdTicker,"VWCE");
 const url = `/api/instruments/${created.json().id}`;
 assert.equal((await call("PATCH",url,{market:"Xetra"})).json().eodhdExchange,"MI");
 assert.equal((await call("PATCH",url,{eodhdTicker:null,eodhdExchange:null})).json().eodhdTicker,null);
});

test("instrument CSV imports listing fields and preserves them when omitted", async t => {
 const { previewImport, commitImport } = await import("@financial-life/data/node/imports");
 const db = openDatabase(":memory:"); t.after(() => db.close());
 const source = {kind:"instruments" as const,csv:"name,asset_type,quotation,market,eodhd_ticker,eodhd_exchange\nETF,etf,per-unit,Italy,VWCE,MI"};
 const p = previewImport(db,source); assert.equal(p.canSave,true);
 commitImport(db,{...source,reviewToken:p.reviewToken,importId:"first"});
 const row = db.prepare("SELECT market,eodhd_ticker,eodhd_exchange FROM instruments").get();
 assert.deepEqual(row,{market:"Italy",eodhd_ticker:"VWCE",eodhd_exchange:"MI"});
 const again = {kind:"instruments" as const,csv:"name,asset_type,quotation\nETF,etf,per-unit"};
 const preview = previewImport(db,again); assert.equal(preview.canSave,true);
 commitImport(db,{...again,reviewToken:preview.reviewToken,importId:"second"});
 assert.deepEqual(db.prepare("SELECT market,eodhd_ticker,eodhd_exchange FROM instruments").get(),row);
});

test("quotation confirmation is required for retrieval and resets when the listing changes", async t => {
 const { fetchPrices } = await import("../apps/api/src/services/eodhd.ts");
 const db = openDatabase(":memory:"), {app, inject} = await createAuthenticatedApi({db}); t.after(async()=>{await app.close();db.close();});
 const call=(method:"POST"|"PATCH",url:string,payload:object)=>inject({method,url,headers:{host:"localhost"},payload});
 const created=await call("POST","/api/instruments",{name:"ETF",assetType:"etf",quotation:"per-unit",eodhdTicker:"A",eodhdExchange:"MI"});
 const id=created.json().id; let count=0;
 const provider=async (_t:string,_e:string,date:string)=>{count++;return {date,quote:"10"};};
 assert.equal((await fetchPrices(db,[id],"2026-11-20",7,provider))[0].status,"failed"); assert.equal(count,0);
 assert.equal((await call("PATCH",`/api/instruments/${id}`,{eodhdQuotationConfirmed:true})).json().eodhdQuotationConfirmed,true);
 assert.equal((await fetchPrices(db,[id],"2026-11-20",7,provider))[0].status,"success");
 const changed=await call("PATCH",`/api/instruments/${id}`,{eodhdTicker:"B"});
 assert.equal(changed.json().eodhdQuotationConfirmed,false);
 assert.equal((await fetchPrices(db,[id],"2026-11-20",7,provider))[0].status,"failed"); assert.equal(count,1);
});

test("instrument CSV can configure existing instruments without clearing unspecified fields", async t => {
 const { previewImport, commitImport } = await import("@financial-life/data/node/imports");
 const { createMetadata,listRecords } = await import("@financial-life/data/node/records");
 const db=openDatabase(":memory:"); t.after(()=>db.close());
 const i=createMetadata(db,"instruments",{name:"ETF",assetType:"etf",quotation:"per-unit",market:"Italy"});
 const source={kind:"instruments" as const,csv:`name,asset_type,quotation,eodhd_ticker,eodhd_exchange\nETF,etf,per-unit,VWCE,MI`};
 const p=previewImport(db,source); assert.equal(p.canSave,true); assert.equal(p.rows[0].disposition,"update");
 commitImport(db,{...source,reviewToken:p.reviewToken,importId:"update"});
 const saved=listRecords(db,"instruments").find(x=>x.id===i.id)!;
 assert.equal(saved.market,"Italy"); assert.equal(saved.eodhdTicker,"VWCE"); assert.equal(saved.eodhdExchange,"MI");
});
