import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '@financial-life/data/node/db';
import { createAuthenticatedApi } from './helpers/authenticated-api.ts';
import { saveBatch, mutateRecord, listRecords } from '@financial-life/data/node/records';
async function setup(t:TestContext){
 const db=openDatabase(':memory:'),{app, inject} = await createAuthenticatedApi({db});t.after(async()=>{await app.close();db.close();});
 db.exec("INSERT INTO accounts(id,name,institution,kind) VALUES('a','Broker A','Bank','broker'),('b','Broker B','Bank','broker'); INSERT INTO instruments(id,name,asset_type,quotation) VALUES('i','Bond','bond','percentage'),('u','Unit Bond','bond','per-unit'),('j','Other','fund','per-unit')");
 const post=async(url:string,payload:unknown,method='POST')=>inject({method:method as any,url,headers:{host:'localhost'},payload:payload as any});
 const trade=(patch:any={})=>saveBatch(db,{kind:'transactions',rows:[{date:'2026-01-01',accountId:'a',instrumentId:'i',action:'buy',quantity:'10000',quote:'97',fee:'0',actualTotal:null,...patch}]},false).records[0] as any;
 const payment=async(patch:any={})=>{const r=await post('/api/bond-payments',{instrumentId:'i',date:'2026-12-15',paymentType:'coupon',amount:'2',referenceDate:null,note:'',...patch});assert.equal(r.statusCode,201,r.body);return r.json();};
 const calendar=async(q='')=>{const r=await inject('/api/bond-calendar?'+new URLSearchParams({...Object.fromEntries(new URLSearchParams('today=2026-11-29&from=2026-01-01&to=2027-12-31')), ...Object.fromEntries(new URLSearchParams(q))}));assert.equal(r.statusCode,200,r.body);return r.json();};
 const decision=async(id:string,patch:any={})=>post('/api/bond-payments/'+id+'/accounts/a',{status:'received',note:'',quantityOverride:null,links:[],...patch},'PUT');
 const income=async(patch:any={})=>{const r=await post('/api/income',{accountId:'a',instrumentId:'i',date:'2026-12-20',paymentType:'coupon',amount:'150',...patch});assert.equal(r.statusCode,201,r.body);return r.json();};
 return {db,app,post,trade,payment,calendar,decision,income, inject};
}
test('bond forecasts preserve precision, captured quotation, account attribution, zero and unknown',async t=>{
 const {trade,payment,calendar,post}=await setup(t);trade();trade({accountId:'b',quantity:'5000'});trade({instrumentId:'u',quantity:'10',quote:'999'});
 const first=await payment();await payment({date:'2027-01-15',amount:'1.125'});await payment({date:'2027-02-15',amount:null});await payment({date:'2027-03-15',amount:'0'});await payment({paymentType:'principal',amount:'100'});await payment({instrumentId:'u',amount:'20'});
 let c=await calendar();assert.equal(c.rows.find((r:any)=>r.paymentId===first.id&&r.accountId==='a').gross,'200');assert.equal(c.totals.coupon.known,'668.75');assert.equal(c.totals.coupon.unknown,2);assert.equal(c.totals.principal.known,'15000');
 assert.equal((await post('/api/bond-payments',{instrumentId:'i',date:'2027-01-01',paymentType:'principal',amount:'100'})).statusCode,409);
 await post('/api/instruments/i',{quotation:'per-unit'},'PATCH');c=await calendar();assert.equal(c.rows.find((r:any)=>r.paymentId===first.id&&r.accountId==='a').gross,'200');assert.equal(c.payments.find((r:any)=>r.id===first.id).basis,'percentage');
});
test('reference histories, future cap, sold and closed accounts, overrides and same-day redemption',async t=>{
 const {trade,payment,calendar,decision,db}=await setup(t);trade();trade({date:'2026-11-20',action:'sell',quantity:'3000'});trade({date:'2026-12-01',quantity:'9000'});
 const p=await payment({amount:'1.125'});let row=(await calendar()).rows[0];assert.equal(row.quantity,'7000');assert.equal(row.referenceDate,'2026-12-14');assert.equal(row.effectiveDate,'2026-11-29');
 assert.equal((await decision(p.id,{status:'unconfirmed',quantityOverride:'8000'})).statusCode,200);row=(await calendar()).rows[0];assert.equal(row.gross,'90');assert.equal(row.overridden,true);
 await decision(p.id,{status:'unconfirmed',quantityOverride:'0'});assert.equal((await calendar()).rows[0].gross,'0');
 const old=await payment({date:'2026-11-25',referenceDate:'2026-11-10'});db.exec("UPDATE accounts SET tracking_end='2026-11-21' WHERE id='a'");assert.equal((await calendar()).rows.find((r:any)=>r.paymentId===old.id).quantity,'10000');
 trade({date:'2026-12-15',action:'redemption',quantity:'16000',actualTotal:'16000'});const maturity=await payment({paymentType:'principal',amount:'100'});const c=(await calendar('&today=2026-12-15'));assert.equal(c.rows.find((r:any)=>r.paymentId===maturity.id).quantity,'16000');
});
test('receipt evidence is explicit, compatible, net and deduplicated across combined components',async t=>{
 const {trade,payment,calendar,decision,income,post,db}=await setup(t);trade();const p=await payment(),m=await payment({paymentType:'principal',amount:'100'}),i=await income();
 assert.equal((await decision(p.id)).statusCode,422);assert.equal((await decision(p.id,{status:'not-expected'})).statusCode,422);
 const bad=await income({instrumentId:'u'});assert.equal((await decision(p.id,{links:[{kind:'income',id:bad.id}]})).statusCode,422);
 assert.equal((await decision(p.id,{links:[{kind:'income',id:i.id}]})).statusCode,200);let c=await calendar();assert.equal(c.rows.find((r:any)=>r.paymentId===p.id).status,'received');assert.equal(c.actuals[0].amount,'150');assert.equal(c.actuals[0].date,'2026-12-20');
 const tx=trade({date:'2026-12-15',action:'redemption',actualTotal:'10150'});assert.equal((await decision(p.id,{links:[{kind:'redemption',id:tx.id}]})).statusCode,422);
 for(const id of [p.id,m.id])assert.equal((await decision(id,{links:[{kind:'redemption',id:tx.id,combined:true}]})).statusCode,200);
 c=await calendar();assert.equal(c.actuals.length,1);assert.equal(c.actuals[0].amount,'10150');assert.equal(c.actuals[0].components.length,2);assert.equal(c.actualNet,'10150');
 const before=[listRecords(db,'transactions'),listRecords(db,'cash'),db.prepare('SELECT * FROM income').all(),db.prepare('SELECT * FROM cash_adjustments').all()];await post('/api/bond-payments/'+m.id,{},'DELETE');assert.deepEqual([listRecords(db,'transactions'),listRecords(db,'cash'),db.prepare('SELECT * FROM income').all(),db.prepare('SELECT * FROM cash_adjustments').all()],before);
});
test('corrections require review and incompatible or deleted actuals cannot retain confirmation',async t=>{
 const {trade,payment,income,decision,calendar,post}=await setup(t);trade();const p=await payment(),i=await income();const links=[{kind:'income',id:i.id}];await decision(p.id,{links});
 await post('/api/income/'+i.id,{amount:'140'},'PATCH');let row=(await calendar()).rows[0];assert.equal(row.needsReview,true);assert.equal(row.links.length,1);
 await decision(p.id,{links});assert.equal((await calendar()).rows[0].needsReview,false);
 await post('/api/bond-payments/'+p.id,{amount:'1.125'},'PATCH');row=(await calendar()).rows[0];assert.equal(row.gross,'112.5');assert.equal(row.needsReview,true);
 await decision(p.id,{links});await post('/api/income/'+i.id,{instrumentId:'u'},'PATCH');row=(await calendar()).rows[0];assert.equal(row.links.length,0);assert.equal(row.status,'unconfirmed');assert.equal(row.needsReview,true);
 await post('/api/income/'+i.id,{instrumentId:'i'},'PATCH');assert.equal((await calendar()).rows[0].links.length,0);
 const next=await income();await decision(p.id,{links:[{kind:'income',id:next.id}]});await post('/api/income/'+next.id,{},'DELETE');row=(await calendar()).rows[0];assert.equal(row.status,'unconfirmed');assert.equal(row.needsReview,true);
});
test('scope totals ignore receipt-status searches; quality and review helpers retain older unresolved events',async t=>{
 const {trade,payment,calendar,decision}=await setup(t);trade();let c=await calendar();assert.equal(c.quality[0].reason,'Missing schedule');const p=await payment({date:'2026-10-15'});await payment({date:'2026-12-15'});
 c=await calendar('&status=received&search=absent');assert.equal(c.rows.length,0);assert.equal(c.totals.coupon.known,'400');assert.equal(c.quality[0].reason,'Missing final maturity');assert.equal(c.awaiting.length,1);
 await decision(p.id,{status:'not-expected',note:'Sold before entitlement'});c=await calendar();assert.equal(c.totals.coupon.known,'200');assert.equal(c.awaiting.length,0);assert.equal(c.indicators.due30,1);
});
test('validation and atomic failures preserve payment and financial records',async t=>{
 const {payment,post,db,trade}=await setup(t);trade();for(const patch of [{amount:'-1'},{date:'2026-02-30'},{instrumentId:'j'},{referenceDate:'2026-02-30'},{amount:2}]){const r=await post('/api/bond-payments',{instrumentId:'i',date:'2026-12-15',paymentType:'coupon',amount:'2',...patch});assert.ok([400,422].includes(r.statusCode),r.body);}
 const p=await payment();assert.equal((await post('/api/instruments/i',{assetType:'stock'},'PATCH')).statusCode,422);
 db.exec("CREATE TRIGGER reject_bond_link BEFORE INSERT ON bond_actual_links BEGIN SELECT RAISE(ABORT,'test failure'); END");const i=(await post('/api/income',{instrumentId:'i',accountId:'a',date:'2026-12-15',paymentType:'coupon',amount:'150'})).json();assert.ok((await post('/api/bond-payments/'+p.id+'/accounts/a',{status:'received',links:[{kind:'income',id:i.id}]},'PUT')).statusCode>=400);assert.equal((db.prepare('SELECT count(*) AS n FROM bond_receipts').get() as any).n,0);
});
test('quantity corrections flag confirmed forecasts, preserve overrides and account-specific states',async t=>{
 const {db,trade,payment,calendar,decision,income,post}=await setup(t);const buy=trade();trade({accountId:'b',quantity:'5000'});const p=await payment(),i=await income();await decision(p.id,{links:[{kind:'income',id:i.id}]});
 mutateRecord(db,'transactions',[buy.id],{quantity:'7000'});let rows=(await calendar()).rows;assert.equal(rows.find((r:any)=>r.accountId==='a').gross,'140');assert.equal(rows.find((r:any)=>r.accountId==='a').needsReview,true);assert.equal(rows.find((r:any)=>r.accountId==='b').status,'unconfirmed');
 await decision(p.id,{quantityOverride:'8000',links:[{kind:'income',id:i.id}]});assert.equal((await calendar()).rows.find((r:any)=>r.accountId==='a').needsReview,true);
 await decision(p.id,{quantityOverride:'8000',links:[{kind:'income',id:i.id}]});mutateRecord(db,'transactions',[buy.id],{quantity:'6000'});rows=(await calendar()).rows;assert.equal(rows.find((r:any)=>r.accountId==='a').quantity,'8000');assert.equal(rows.find((r:any)=>r.accountId==='a').needsReview,false);
 await post('/api/income/'+i.id,{amount:'0'},'PATCH');assert.equal((await calendar()).actualNet,'0');
});
test('F06 month review includes older unresolved events and deduplicates combined actual identities',async t=>{
 const {bondMonthlyReview}=await import('@financial-life/data/node/bonds');const {db,trade,payment,decision}=await setup(t);trade();const old=await payment({date:'2026-10-01'}),coupon=await payment(),principal=await payment({paymentType:'principal',amount:'100'});const tx=trade({date:'2026-12-15',action:'redemption',actualTotal:'10150'});
 for(const p of [coupon,principal])await decision(p.id,{links:[{kind:'redemption',id:tx.id,combined:true}]});
 const review=bondMonthlyReview(db,'2026-12','2026-12-20');assert.equal(review.rows.length,3);assert.equal(review.rows.find(r=>r.paymentId===old.id)?.status,'unconfirmed');assert.equal(review.actuals.length,1);assert.equal(review.actuals[0].amount,'10150');assert.deepEqual(review.actuals[0].components.toSorted(),[coupon.id+':a',principal.id+':a'].toSorted());
});
test('unknown principal-only schedules, zero overrides, manual dates and signed actual settlements stay separate',async t=>{
 const {trade,payment,decision,calendar,post,db}=await setup(t);trade();const m=await payment({date:'2026-11-29',paymentType:'principal',amount:null});let c=await calendar();assert.equal(c.totals.principal.unknown,1);assert.equal(c.totals.coupon.known,'0');assert.equal(c.indicators.dueToday,1);assert.deepEqual(c.quality.map((q:any)=>q.reason),['Unknown payment amounts']);
 const tx=trade({date:'2026-11-29',action:'redemption',quote:'0',fee:'5'});await decision(m.id,{links:[{kind:'redemption',id:tx.id}]});c=await calendar();assert.equal(c.actualNet,'-5');assert.equal(c.rows[0].gross,null);assert.equal(c.rows[0].date,'2026-11-29');
 await post('/api/transactions/'+tx.id,{actualTotal:'0'},'PATCH');c=await calendar();assert.equal(c.actualNet,'0');assert.equal(c.rows[0].needsReview,true);
 const actualBefore=JSON.stringify(listRecords(db,'transactions'));await decision(m.id,{status:'unconfirmed',quantityOverride:'0',links:[]});c=await calendar();assert.equal(c.rows[0].gross,'0');assert.equal(c.totals.principal.unknown,0);assert.equal(JSON.stringify(listRecords(db,'transactions')),actualBefore);
});
test('income cannot confirm principal and redemption corrections remove incompatible confirmation permanently',async t=>{
 const {db,trade,payment,income,decision,calendar,post}=await setup(t);trade();trade({instrumentId:'u',quantity:'10000'});const principal=await payment({paymentType:'principal',amount:'100'}),coupon=await payment(),i=await income();
 assert.equal((await decision(principal.id,{links:[{kind:'income',id:i.id}]})).statusCode,422);
 const tx=trade({date:'2026-12-15',action:'redemption',actualTotal:'10150'});await decision(principal.id,{links:[{kind:'redemption',id:tx.id}]});await decision(coupon.id,{links:[{kind:'redemption',id:tx.id,combined:true}]});
 await post('/api/transactions/'+tx.id,{instrumentId:'u'},'PATCH');let c=await calendar();for(const r of c.rows){assert.equal(r.status,'unconfirmed');assert.equal(r.links.length,0);assert.equal(r.needsReview,true);}
 await post('/api/transactions/'+tx.id,{instrumentId:'i'},'PATCH');assert.equal((await calendar()).actuals.length,0);
 await decision(principal.id,{links:[{kind:'redemption',id:tx.id}]});await post('/api/transactions/'+tx.id,{},'DELETE');c=await calendar();assert.equal(c.rows.find((r:any)=>r.paymentId===principal.id).needsReview,true);assert.equal(c.actuals.length,0);
 assert.equal(listRecords(db,'transactions').length,2);
});
test('schedule type correction removes incompatible links and failed receipt writes roll back prior evidence',async t=>{
 const {db,trade,payment,income,decision,calendar,post}=await setup(t);trade();const p=await payment(),i=await income();await decision(p.id,{links:[{kind:'income',id:i.id}]});
 db.exec("CREATE TRIGGER reject_bond_receipt BEFORE UPDATE ON bond_receipts WHEN NEW.note='reject' BEGIN SELECT RAISE(ABORT,'test failure'); END");
 assert.ok((await decision(p.id,{note:'reject',status:'unconfirmed',links:[]})).statusCode>=400);assert.equal((await calendar()).rows[0].status,'received');assert.equal((await calendar()).actuals[0].id,i.id);
 await post('/api/bond-payments/'+p.id,{paymentType:'principal'},'PATCH');const row=(await calendar()).rows[0];assert.equal(row.links.length,0);assert.equal(row.status,'unconfirmed');assert.equal(row.needsReview,true);
 assert.equal((db.prepare('SELECT count(*) AS n FROM income').get() as any).n,1);
});

test('an incomplete schedule remains a quality item after a full sale',async t=>{
 const {trade,payment,calendar}=await setup(t);trade();await payment();trade({date:'2026-11-20',action:'sell'});const c=await calendar();assert.equal(c.rows.length,0);assert.ok(c.quality.some((q:any)=>q.reason==='Missing final maturity'));
});
test('a quantity correction stays marked for review even if later restored before opening Calendar',async t=>{
 const {db,trade,payment,income,decision,calendar}=await setup(t);const buy=trade(),p=await payment(),i=await income();await decision(p.id,{links:[{kind:'income',id:i.id}]});mutateRecord(db,'transactions',[buy.id],{quantity:'7000'});mutateRecord(db,'transactions',[buy.id],{quantity:'10000'});assert.equal((await calendar()).rows[0].needsReview,true);
});
test('receipt evidence order cannot create a review flag without a correction',async t=>{
 const {trade,payment,income,decision,calendar}=await setup(t);trade();const p=await payment({date:'2026-11-20'}),a=await income(),b=await income({amount:'25'});const links=[a,b].map(i=>({kind:'income',id:i.id})).sort((a,b)=>b.id.localeCompare(a.id));const result=await decision(p.id,{links});assert.equal(result.statusCode,200,result.body);assert.equal(result.json().needsReview,false);const c=await calendar();assert.equal(c.rows[0].needsReview,false);assert.equal(c.awaiting.length,0);assert.equal(c.actualNet,'175');
});
test('schedules, receipt decisions, corrections and deletion leave F02 cash and F03 returns unchanged',async t=>{
 const {db,app,trade,payment,income,decision,post, inject} = await setup(t);
 saveBatch(db,{kind:'cash',rows:[{accountId:'a',date:'2025-12-30',balance:'20000'}]});
 trade({cashAdjustment:true});const tx=trade({date:'2026-12-15',action:'redemption',actualTotal:'10150',cashAdjustment:true});const separate=await income({amount:'25'});
 const reports=async()=>Promise.all(['/api/reports/holdings?date=2026-12-31&accountIds=a','/api/reports/returns?from=2026-01-01&to=2026-12-31&accountIds=a'].map(async url=>{const response=await inject(url);assert.equal(response.statusCode,200,response.body);return response.json();}));
 const before=await reports(),sources=[listRecords(db,'transactions'),listRecords(db,'cash'),db.prepare('SELECT * FROM income').all(),db.prepare('SELECT * FROM cash_adjustments').all()];
 const coupon=await payment(),principal=await payment({paymentType:'principal',amount:'100'});
 for(const p of [coupon,principal])assert.equal((await decision(p.id,{links:[{kind:'redemption',id:tx.id,combined:true}]})).statusCode,200);
 assert.deepEqual(await reports(),before);
 await decision(coupon.id,{status:'partial',quantityOverride:'8000',links:[{kind:'income',id:separate.id}]});await post('/api/bond-payments/'+coupon.id,{amount:'1.125',referenceDate:'2026-11-01'},'PATCH');assert.deepEqual(await reports(),before);
 for(const p of [coupon,principal])assert.equal((await post('/api/bond-payments/'+p.id,{},'DELETE')).statusCode,204);
 assert.deepEqual(await reports(),before);assert.deepEqual([listRecords(db,'transactions'),listRecords(db,'cash'),db.prepare('SELECT * FROM income').all(),db.prepare('SELECT * FROM cash_adjustments').all()],sources);
});
test('version7 upgrades through ordered F02-F05 migrations and retains schedules and receipt evidence after reopen',async t=>{
 const {default:Database}=await import('better-sqlite3');const {mkdtempSync,readFileSync,readdirSync,rmSync}=await import('node:fs');const {tmpdir}=await import('node:os');const {join}=await import('node:path');const {saveBondPayment,saveBondReceipt,bondCalendar}=await import('@financial-life/data/node/bonds');
 const directory=mkdtempSync(join(tmpdir(),'financial-life-f05-upgrade-')),path=join(directory,'data.sqlite');t.after(()=>rmSync(directory,{recursive:true,force:true}));
 let db=new Database(path);const migrations=new URL('./', import.meta.resolve('@financial-life/data/migrations/001-initial.sql'));
 for(const file of readdirSync(migrations).filter(file=>/^00[1-7]-/.test(file)).sort())db.exec(readFileSync(new URL(file,migrations),'utf8'));
 db.exec("PRAGMA user_version=7; INSERT INTO accounts(id,name,institution,kind) VALUES('a','Legacy Broker','Bank','broker'); INSERT INTO instruments(id,name,asset_type,quotation) VALUES('i','Legacy Bond','bond','percentage'); INSERT INTO transactions(id,account_id,instrument_id,date,within_day_order,action,quantity,quote,fee,actual_total) VALUES('legacy','a','i','2026-01-01',1,'buy','10000','97','0','9700.000000000000000001'); INSERT INTO cash_snapshots VALUES('a','2025-12-31','20000');");db.close();
 db=openDatabase(path);
 try{
  assert.ok(Number(db.pragma('user_version',{simple:true}))>=11);
  for(const table of ['cash_adjustments','income','allocation_configuration','bond_payments','bond_receipts','bond_actual_links'])assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table),table);
  assert.equal(listRecords(db,'transactions')[0].actualTotal,'9700.000000000000000001');assert.equal(listRecords(db,'cash')[0].balance,'20000');
  for(const table of ['cash_adjustments','income','bond_payments'])assert.equal((db.prepare('SELECT count(*) AS n FROM '+table).get() as {n:number}).n,0);
  db.prepare('INSERT INTO allocation_configuration(singleton,account_ids,targets) VALUES(1,?,?)').run('["a"]','{"government-bonds":"100"}');
  const p=saveBondPayment(db,{instrumentId:'i',date:'2026-12-15',paymentType:'coupon',amount:'1.125'});
  db.prepare('INSERT INTO income(id,date,account_id,instrument_id,payment_type,amount,note) VALUES(?,?,?,?,?,?,?)').run('coupon','2026-12-20','a','i','coupon','90','Actual receipt');
  saveBondReceipt(db,p.id,'a',{status:'received',quantityOverride:'8000',links:[{kind:'income',id:'coupon'}]},'2026-12-20');
  const filter={today:'2026-12-20',from:'2026-12-01',to:'2026-12-31'},before=bondCalendar(db,filter);assert.equal(before.rows[0].gross,'90');assert.equal(before.rows[0].needsReview,false);
  db.close();db=openDatabase(path);assert.ok(Number(db.pragma('user_version',{simple:true}))>=11);assert.deepEqual(bondCalendar(db,filter),before);assert.deepEqual(db.prepare('SELECT account_ids,targets FROM allocation_configuration').get(),{account_ids:'["a"]',targets:'{"government-bonds":"100"}'});assert.deepEqual(db.pragma('foreign_key_check'),[]);
 }finally{db.close();}
});
test('receipt saves use Calendar day and retain its confirmed quantity horizon across corrections',async t=>{
 const {trade,payment,income,calendar,post,db}=await setup(t),day='2090-01-02';
 const buy=trade({date:day}),future=trade({date:'2090-01-03',quantity:'1000'}),other=trade({accountId:'b',date:day,quantity:'5000'}),p=await payment({date:'2090-01-20'}),i=await income({date:day});
 const links=[{kind:'income',id:i.id}],save=(patch:any={})=>post(`/api/bond-payments/${p.id}/accounts/a?today=${day}`,{status:'received',links,...patch},'PUT'),row=async()=>(await calendar('&today='+day+'&to=2090-12-31')).rows.find((r:any)=>r.paymentId===p.id&&r.accountId==='a');
 const saved=await save();assert.equal(saved.statusCode,200,saved.body);assert.equal(saved.json().quantity,'10000');assert.equal((await row()).needsReview,false);
 mutateRecord(db,'transactions',[future.id],{quantity:'2000'});mutateRecord(db,'transactions',[other.id],{quantity:'4000'});assert.equal((await row()).needsReview,false);
 mutateRecord(db,'transactions',[buy.id],{quantity:'7000'});mutateRecord(db,'transactions',[buy.id],{quantity:'10000'});assert.equal((await row()).needsReview,true);
 await save();assert.equal((await row()).needsReview,false);
 const before=db.prepare('SELECT * FROM bond_receipts').all();assert.equal((await post(`/api/bond-payments/${p.id}/accounts/a?today=2090-02-30`,{status:'unconfirmed',links:[]},'PUT')).statusCode,422);assert.deepEqual(db.prepare('SELECT * FROM bond_receipts').all(),before);
 await save({quantityOverride:'8000'});await save({quantityOverride:'8000'});mutateRecord(db,'transactions',[buy.id],{quantity:'7000'});mutateRecord(db,'transactions',[buy.id],{quantity:'10000'});assert.equal((await row()).needsReview,false);
 await save({quantityOverride:null});await save({quantityOverride:null});await post('/api/bond-payments/'+p.id,{referenceDate:'2090-01-01'},'PATCH');await save();mutateRecord(db,'transactions',[buy.id],{quantity:'7000'});mutateRecord(db,'transactions',[buy.id],{quantity:'10000'});assert.equal((await row()).needsReview,false);
 await post('/api/bond-payments/'+p.id,{referenceDate:null},'PATCH');await save();mutateRecord(db,'transactions',[buy.id],{quantity:'7000'});mutateRecord(db,'transactions',[buy.id],{quantity:'10000'});assert.equal((await row()).needsReview,true);
});
