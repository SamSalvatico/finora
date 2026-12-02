import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '@financial-life/data/node/db';
import { createAuthenticatedApi } from './helpers/authenticated-api.ts';
import { saveBatch, listRecords, mutateRecord } from '@financial-life/data/node/records';
async function setup(t: TestContext) {
 const db=openDatabase(':memory:'), {app, inject} = await createAuthenticatedApi({db}); t.after(async()=>{await app.close();db.close();});
 db.exec("INSERT INTO accounts(id,name,institution,kind) VALUES('a','Broker','Bank','broker'),('b','Other','Bank','broker'); INSERT INTO instruments(id,name,asset_type,quotation) VALUES('i','ETF','etf','per-unit'),('j','Bond','bond','percentage');");
 const trade=(patch:any={})=>saveBatch(db,{kind:'transactions',rows:[{accountId:'a',instrumentId:'i',date:'2025-01-01',action:'buy',quantity:'10',quote:'100',fee:'0',actualTotal:null,...patch}]},false).records[0] as any;
 const report=async(q='from=2026-01-01&to=2026-12-31')=>{const r=await inject('/api/reports/returns?'+q);assert.equal(r.statusCode,200,r.body);return r.json();};
 const income=async(patch:any={})=>{const r=await inject({method:'POST',url:'/api/income',headers:{host:'localhost'},payload:{accountId:'a',instrumentId:'i',date:'2026-12-31',paymentType:'dividend',amount:'50',...patch}});assert.equal(r.statusCode,201,r.body);return r.json();};
 const prices=()=>db.exec("INSERT INTO prices VALUES('i','2025-12-31','100'),('i','2026-12-31','110')");
 return {db,app,trade,report,income,prices, inject};
}
const rate=(actual:any,expected:number)=>assert.ok(Math.abs(Number(actual)-expected)<0.000001,`${actual} != ${expected}`);
test('return boundaries, separate income and income corrections preserve holdings and cash',async t=>{
 const {db,app,trade,report,income,prices, inject} = await setup(t);trade();prices();
 let r=await report();rate(r.total.xirr,10);assert.equal(r.total.gain,'100');assert.equal(r.total.income,'0');
 const before=JSON.stringify([listRecords(db,'transactions'),listRecords(db,'cash')]); const row=await income();
 r=await report();rate(r.total.xirr,15);assert.equal(r.total.gain,'150');assert.equal(r.total.opening,'1000');assert.equal(r.flows[0].date,'2025-12-31');
 assert.equal((await inject({method:'PATCH',url:'/api/income/'+row.id,headers:{host:'localhost'},payload:{amount:'0'}})).statusCode,200);rate((await report()).total.xirr,10);
 assert.equal((await inject({method:'DELETE',url:'/api/income/'+row.id,headers:{host:'localhost'}})).statusCode,204);
 assert.equal(before,JSON.stringify([listRecords(db,'transactions'),listRecords(db,'cash')]));
});
test('new purchases are flows, totals combine amounts, closed accounts and late income remain',async t=>{
 const {db,trade,report,income,prices}=await setup(t);trade();prices();trade({date:'2026-12-31',quantity:'10',quote:'100',actualTotal:'1000'});
 let r=await report();rate(r.total.xirr,20);assert.equal(r.total.gain,'200');
 trade({accountId:'b',quantity:'90',quote:'100'});db.exec("INSERT INTO prices VALUES('j','2026-12-31','100')");
 r=await report();assert.equal(r.byAccount.length,2);assert.equal((await report('from=2026-01-01&to=2026-12-31&accountIds=b')).total.gain,'900');
 mutateRecord(db,'accounts',['b'],{trackingEnd:'2025-12-31'});assert.equal((await report()).byAccount.length,2);
 trade({date:'2026-12-31',action:'sell',quantity:'20',quote:'110',actualTotal:'2200'});await income({date:'2027-01-10',amount:'20'});
 r=await report('from=2027-01-01&to=2027-12-31&accountIds=a');assert.equal(r.total.gain,'20');assert.equal(r.byInstrument.length,1);assert.equal(r.total.xirr,null);
});
test('actual settlements, zero, percentage quotation, negative proceeds and missing boundary prices',async t=>{
 const {db,trade,report,prices}=await setup(t);trade();prices();trade({date:'2026-12-31',action:'redemption',actualTotal:'1020',fee:'99'});
 let r=await report();rate(r.total.xirr,2);assert.equal(r.total.gain,'20');assert.equal(r.total.closing,'0');
 db.exec("DELETE FROM prices");r=await report();assert.equal(r.total.gain,null);assert.equal(r.total.xirr,null);assert.equal(r.total.complete,false);
});
test('same-day sources remain audited while net dates determine span and unavailable cases retain gain',async t=>{
 const {trade,report,db}=await setup(t);trade({date:'2026-01-01',quantity:'1',quote:'1000'});trade({date:'2026-01-01',action:'sell',quantity:'1',quote:'1100'});
 let r=await report();assert.equal(r.total.xirr,null);assert.equal(r.total.gain,'100');assert.equal(r.flows.filter((x:any)=>['buy','sell'].includes(x.source)).length,2);assert.match(r.total.reason,/elapsed/i);
 db.exec('DELETE FROM transactions; DELETE FROM prices');trade({date:'2026-01-01',quantity:'1',quote:'1000'});db.exec("INSERT INTO prices VALUES('i','2026-12-31','1100')");r=await report();rate(r.total.xirr,10.028806298);assert.equal(r.total.shortDuration,true);
});
test('ambiguous sign changes never select an arbitrary XIRR; empty and absent signs are unavailable',async t=>{
 const {trade,report,db}=await setup(t);assert.equal((await report()).total.gain,'0');
 trade({date:'2023-01-01',quantity:'1',quote:'100'});trade({date:'2024-01-01',action:'sell',quantity:'1',quote:'230'});trade({date:'2024-12-31',quantity:'1',quote:'132'});db.exec("INSERT INTO prices VALUES('i','2024-12-31','0') ON CONFLICT(instrument_id,date) DO UPDATE SET quote='0'");
 const r=await report('from=2023-01-01&to=2024-12-31');assert.equal(r.total.xirr,null);assert.match(r.total.reason,/unique|ambig/i);
});
test('income validation permits zero and no current holding, rejects missing references and bad values',async t=>{
 const {app,income, inject} = await setup(t);await income({amount:'0'});
 for(const patch of [{amount:'-1'},{accountId:'missing'},{instrumentId:'missing'},{date:'2026-02-30'},{paymentType:'interest'}]){const r=await inject({method:'POST',url:'/api/income',headers:{host:'localhost'},payload:{date:'2026-01-01',accountId:'a',instrumentId:'i',paymentType:'coupon',amount:'1',...patch}});assert.ok([400,422].includes(r.statusCode),r.body);}
 for(const query of ['from=x&to=y','from=2026-02-01&to=2026-01-01','from=2026-01-01&to=2026-12-31&assetTypes=wrong'])assert.equal((await inject('/api/reports/returns?'+query)).statusCode,422);
});
test('income CSV duplicate review, retry receipt, atomic validation and corrections',async t=>{
 const {app,income, inject} = await setup(t);await income();const csv='date,account,instrument,payment_type,amount\n2026-12-31,a,i,dividend,50';
 const post=async(url:string,payload:any)=>inject({method:'POST',url,headers:{host:'localhost'},payload});
 let p=await post('/api/imports/preview',{kind:'income',csv});assert.equal(p.statusCode,200,p.body);let preview=p.json();assert.equal(preview.canSave,false);
 const choices={[preview.rows[0].duplicateKey]:'keep'};p=await post('/api/imports/preview',{kind:'income',csv,choices});preview=p.json();assert.equal(preview.canSave,true,p.body);
 const payload={kind:'income',csv,choices,reviewToken:preview.reviewToken,importId:'income-test'};assert.equal((await post('/api/imports',payload)).statusCode,201);assert.equal((await post('/api/imports',payload)).statusCode,201);assert.equal((await inject('/api/income')).json().length,2);
 const bad=await post('/api/imports/preview',{kind:'income',csv:csv+'\n2026-12-31,a,i,coupon,-1'});assert.equal(bad.json().canSave,false);assert.equal((await inject('/api/income')).json().length,2);
});

test('opening and closing values combine across instruments instead of averaging rates',async t=>{
 const {db,trade,report}=await setup(t);trade();trade({instrumentId:'j',quantity:'9000',quote:'100'});
 db.exec("INSERT INTO prices VALUES('i','2025-12-31','100'),('i','2026-12-31','110'),('j','2025-12-31','100'),('j','2026-12-31','120')");
 const r=await report();rate(r.total.xirr,19);assert.equal(r.total.gain,'1900');rate(r.byInstrument.find((x:any)=>x.id==='i').xirr,10);rate(r.byInstrument.find((x:any)=>x.id==='j').xirr,20);
 const filtered=await report('from=2026-01-01&to=2026-12-31&assetTypes=bond');assert.equal(filtered.total.gain,'1800');
});
test('From purchases, fees, actual sales and zero settlements are counted once',async t=>{
 const {db,trade,report}=await setup(t);const buy=trade({date:'2025-12-31',quantity:'10',quote:'100',fee:'5'});
 db.exec("INSERT INTO prices VALUES('i','2026-12-31','110')");let r=await report('from=2025-12-31&to=2026-12-31');assert.equal(r.total.gain,'95');rate(r.total.xirr,(1100/1005-1)*100);
 trade({date:'2026-12-31',action:'sell',quantity:'10',quote:'120',fee:'5',actualTotal:'1190'});r=await report('from=2025-12-31&to=2026-12-31');assert.equal(r.total.gain,'185');assert.equal(r.total.closing,'0');
 mutateRecord(db,'transactions',[buy.id],{fee:'0'});r=await report('from=2025-12-31&to=2026-12-31');rate(r.total.xirr,19);assert.equal(r.total.gain,'190');
 const sale=listRecords(db,'transactions').find(x=>x.action==='sell')!;mutateRecord(db,'transactions',[sale.id],{actualTotal:'0'});r=await report('from=2025-12-31&to=2026-12-31');assert.equal(r.total.gain,'-1000');assert.equal(r.total.xirr,null);
 mutateRecord(db,'transactions',[sale.id],{actualTotal:null,quote:'0',fee:'5'});r=await report('from=2025-12-31&to=2026-12-31');assert.equal(r.total.disposals,'-5');assert.equal(r.total.gain,'-1005');
});
test('missing boundary prices affect only required groups; future prices are excluded and corrections recalculate',async t=>{
 const {db,trade,report,prices}=await setup(t);trade();prices();trade({instrumentId:'j',quantity:'1000',quote:'100'});db.exec("DELETE FROM prices WHERE instrument_id='j'; INSERT INTO prices VALUES('j','2027-01-01','120')");
 let r=await report();assert.equal(r.total.opening,null);assert.equal(r.total.closing,null);assert.equal(r.total.gain,null);assert.equal(r.total.knownOpening,'1000');assert.equal(r.byInstrument.find((x:any)=>x.id==='i').gain,'100');
 db.exec("INSERT INTO prices VALUES('j','2025-12-30','100')");r=await report();assert.equal(r.total.gain,'100');assert.equal(r.flows.find((f:any)=>f.instrumentId==='j'&&f.source==='closing').priceDate,'2025-12-30');
 mutateRecord(db,'prices',['i','2026-12-31'],{quote:'120'});r=await report();assert.equal(r.total.gain,'200');
});
test('zero net dates cannot extend warning span and no finite solution never becomes zero percent',async t=>{
 const {db,trade,report}=await setup(t);trade({date:'2024-01-01',quantity:'1',quote:'100'});trade({date:'2024-01-01',quantity:'1',quote:'100',action:'sell'});trade({date:'2026-01-01',quantity:'1',quote:'100'});db.exec("INSERT INTO prices VALUES('i','2026-12-31','110')");
 const r=await report('from=2024-01-01&to=2026-12-31');assert.equal(r.total.spanDays,364);assert.equal(r.total.shortDuration,true);assert.equal(r.flows.filter((f:any)=>f.date==='2024-01-01').length,2);
 db.exec("UPDATE prices SET quote='0' WHERE instrument_id='i' AND date='2026-12-31'");assert.equal((await report('from=2024-01-01&to=2026-12-31')).total.xirr,null);
});
test('income import revalidates stale previews and rolls back insertion failures with no receipt',async t=>{
 const {db,app,income, inject} = await setup(t);const csv='date,account,instrument,payment_type,amount\n2026-12-31,a,i,dividend,50\n2026-12-31,a,i,coupon,51';
 const post=async(url:string,payload:any)=>inject({method:'POST',url,headers:{host:'localhost'},payload});
 let preview=(await post('/api/imports/preview',{kind:'income',csv})).json();await income({amount:'1'});
 assert.equal((await post('/api/imports',{kind:'income',csv,reviewToken:preview.reviewToken,importId:'stale'})).statusCode,409);
 preview=(await post('/api/imports/preview',{kind:'income',csv})).json();db.exec("CREATE TRIGGER reject_income BEFORE INSERT ON income WHEN NEW.amount='51' BEGIN SELECT RAISE(ABORT,'test failure'); END;");
 assert.equal((await post('/api/imports',{kind:'income',csv,reviewToken:preview.reviewToken,importId:'rollback'})).statusCode,409);
 assert.equal((await inject('/api/income')).json().length,1);assert.equal((db.prepare('SELECT count(*) AS n FROM import_receipts').get() as {n:number}).n,0);
});

test('an exactly balanced unique cash-flow schedule returns exact zero percent',async t=>{
 const {trade,report,prices,db}=await setup(t);trade();prices();db.exec("UPDATE prices SET quote='100' WHERE instrument_id='i' AND date='2026-12-31'");
 assert.equal((await report()).total.xirr,'0');
});

test('all recorded history includes income-only accounts and late payment dates',async t=>{
 const {app,income, inject} = await setup(t);await income({date:'2027-01-10',amount:'20'});
 const history=(await inject('/api/reports/history?accountIds=a&includeCash=false')).json();assert.equal(history.from,'2027-01-10');assert.equal(history.to,'2027-01-10');
 const filtered=(await inject('/api/reports/history?accountIds=b&includeCash=false')).json();assert.equal(filtered.from,null);
});

test('income before a later contribution retains a uniquely established gain or loss rate',async t=>{
 const {db,trade,report,income,prices}=await setup(t);trade();prices();await income({date:'2026-04-01',amount:'50'});trade({date:'2026-07-01',quantity:'1',quote:'100'});
 for(const closing of ['1200','900']) {
  const quote=String(Number(closing)/11);db.prepare("UPDATE prices SET quote=? WHERE instrument_id='i' AND date='2026-12-31'").run(quote);
  const r=await report();assert.notEqual(r.total.xirr,null,r.total.reason);const rateValue=Number(r.total.xirr)/100;
  const residual=r.flows.reduce((sum:number,f:any)=>sum+Number(f.amount)/Math.pow(1+rateValue,(Date.parse(f.date)-Date.parse('2025-12-31'))/86400000/365),0);
  assert.ok(Math.abs(residual)<1e-7,String(residual));assert.equal(rateValue>0,closing==='1200');
 }
});

test('F02 cash adjustment choices cannot change investment return and income never changes calculated cash',async t=>{
 const {db,app,report,income, inject} = await setup(t);
 saveBatch(db,{kind:'cash',rows:[{accountId:'a',date:'2025-12-30',balance:'5000'}]});
 const response=await inject({method:'POST',url:'/api/transactions',headers:{host:'localhost'},payload:{accountId:'a',instrumentId:'i',date:'2025-12-31',action:'buy',quantity:'10',quote:'100',fee:'0',cashAdjustment:true,saveId:'f03-cash-neutral'}});assert.equal(response.statusCode,201,response.body);
 db.exec("INSERT INTO prices VALUES('i','2026-12-31','110')");
 const cash=async()=>(await inject('/api/reports/holdings?date=2026-12-31&accountIds=a')).json().cash[0];
 const snapshots=JSON.stringify(listRecords(db,'cash'));assert.equal((await cash()).value,'4000');let before=await report();rate(before.total.xirr,10);
 const payment=await income();assert.equal((await cash()).value,'4000');rate((await report()).total.xirr,15);
 await inject({method:'PATCH',url:'/api/income/'+payment.id,headers:{host:'localhost'},payload:{amount:'25'}});assert.equal((await cash()).value,'4000');
 const enabled=await report();mutateRecord(db,'transactions',[response.json().id],{cashAdjustment:false});assert.deepEqual(await report(),enabled);assert.equal((await cash()).value,'5000');
 mutateRecord(db,'transactions',[response.json().id],{cashAdjustment:true});assert.deepEqual(await report(),enabled);assert.equal((await cash()).value,'4000');
 await inject({method:'DELETE',url:'/api/income/'+payment.id,headers:{host:'localhost'}});assert.equal((await cash()).value,'4000');assert.equal(JSON.stringify(listRecords(db,'cash')),snapshots);assert.deepEqual(await report(),before);
 assert.deepEqual(await report('from=2026-01-01&to=2026-12-31&includeCash=false'),before);
});

test('version7 databases upgrade through cash and income migrations without inventing legacy cash links',async t=>{
 const {default:Database}=await import('better-sqlite3');const {mkdtempSync,readFileSync,readdirSync,rmSync}=await import('node:fs');const {tmpdir}=await import('node:os');const {join}=await import('node:path');
 const directory=mkdtempSync(join(tmpdir(),'financial-life-f03-upgrade-')),path=join(directory,'data.sqlite');t.after(()=>rmSync(directory,{recursive:true,force:true}));
 let db=new Database(path);const migrations=new URL('./', import.meta.resolve('@financial-life/data/migrations/001-initial.sql'));
 for(const file of readdirSync(migrations).filter(file=>/^00[1-7]-/.test(file)).sort())db.exec(readFileSync(new URL(file,migrations),'utf8'));
 db.exec("PRAGMA user_version=7; INSERT INTO accounts(id,name,institution,kind) VALUES('a','Broker','Bank','broker'); INSERT INTO instruments(id,name,asset_type,quotation) VALUES('i','ETF','etf','per-unit'); INSERT INTO transactions(id,account_id,instrument_id,date,within_day_order,action,quantity,quote,fee,actual_total) VALUES('legacy','a','i','2025-12-31',1,'buy','10','100','0','1000.000000000000000001'); INSERT INTO prices VALUES('i','2025-12-31','100'),('i','2026-12-31','110'); INSERT INTO cash_snapshots VALUES('a','2025-12-30','5000');");db.close();
 db=openDatabase(path);const {app, inject} = await createAuthenticatedApi({db});t.after(async()=>{await app.close();db.close();});assert.ok(Number(db.pragma('user_version',{simple:true}))>=9);
 assert.equal((db.prepare('SELECT count(*) AS n FROM income').get() as {n:number}).n,0);assert.equal((db.prepare('SELECT count(*) AS n FROM cash_adjustments').get() as {n:number}).n,0);assert.equal(listRecords(db,'transactions')[0].actualTotal,'1000.000000000000000001');
 const before=(await inject('/api/reports/returns?from=2026-01-01&to=2026-12-31')).json();rate(before.total.xirr,10);
 const created=await inject({method:'POST',url:'/api/income',headers:{host:'localhost'},payload:{date:'2026-12-31',accountId:'a',instrumentId:'i',paymentType:'dividend',amount:'50'}});assert.equal(created.statusCode,201,created.body);rate((await inject('/api/reports/returns?from=2026-01-01&to=2026-12-31')).json().total.xirr,15);
 assert.equal((await inject('/api/reports/holdings?date=2026-12-31')).json().cash[0].value,'5000');
});
