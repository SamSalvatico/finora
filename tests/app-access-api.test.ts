import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {initializeReplica,enrollReplica,blockReplica} from '../packages/sync/src/local.ts';
import {createBackup} from '@financial-life/data/node/backups';
import {openDatabase} from '@financial-life/data/node/db';
import {buildApp} from '../apps/api/src/app.ts';
import {createAppAccess} from '../apps/api/src/access.ts';
async function fixture(t:{after:(fn:()=>Promise<void>)=>void}) {
 const dir=mkdtempSync(join(tmpdir(),'access-api-')),db=openDatabase(':memory:');
 const access=createAppAccess({statePath:join(dir,'state.json')});await access.replaceCredential('123456','123456');
 const app=buildApp({db,access});
 t.after(async()=>{await app.close();db.close();rmSync(dir,{recursive:true,force:true});});
 const {token,session}=await access.unlock('123456');
 const headers={host:'localhost',origin:'http://localhost',cookie:`app_session=${token}`,'x-app-csrf':session.csrf};
 return {db,access,app,headers};
}
test('protects reads writes downloads and sync by default',async t=>{
 const {app,headers}=await fixture(t);
 for(const [method,url] of [['GET','/api/accounts'],['POST','/api/accounts'],['POST','/api/backups/download'],['GET','/api/sync/status'],['GET','/api/access/future'],['GET','/api/unknown']]) {
  const r=await app.inject({method:method as 'GET',url,payload:method==='POST'?{}:undefined});assert.equal(r.statusCode,401,r.body);assert.equal(r.json().code,'app_locked');
 }
 assert.equal((await app.inject({url:'/api/accounts',headers})).statusCode,200);
 const health=await app.inject('/api/health');assert.deepEqual(health.json(),{status:'ok'});assert.equal(health.headers['x-dataset-generation'],undefined);
 assert.equal((await app.inject('/api/access/status')).json().csrf,undefined);
 assert.equal((await app.inject('/api/accounts')).headers['cache-control'],'no-store');
});
test('new child routes inherit protection',async t=>{
 const {app,headers}=await fixture(t);
 app.register(async child=>{child.get('/api/future',async()=>({secret:true}));child.get('/alternate-export',async()=>({secret:true}));});
 assert.equal((await app.inject('/api/future')).statusCode,401);
 assert.equal((await app.inject('/alternate-export')).statusCode,401);
 assert.deepEqual((await app.inject({url:'/api/future',headers})).json(),{secret:true});
});
test('rejects foreign Host and Origin',async t=>{
 const {app,headers}=await fixture(t);
 for(const patch of [{host:'evil.example'},{origin:'https://evil.example'},{'sec-fetch-site':'cross-site'}])
  assert.equal((await app.inject({url:'/api/accounts',headers:{...headers,...patch}})).statusCode,403);
 assert.equal((await app.inject({method:'POST',url:'/api/access/unlock',payload:{pin:'123456'}})).statusCode,403);
});
test('requires CSRF for state changes',async t=>{
 const {app,headers}=await fixture(t);
 assert.equal((await app.inject({method:'POST',url:'/api/access/lock',headers:{...headers,'x-app-csrf':''},payload:{}})).statusCode,403);
 for(const payload of [{pin:'123456',extra:true},{pin:'1'.repeat(10000)}])
  assert.ok([400,413].includes((await app.inject({method:'POST',url:'/api/access/unlock',headers,payload})).statusCode));
 for(let i=0;i<5;i++) await app.inject({method:'POST',url:'/api/access/unlock',headers,payload:{pin:'000000'}});
 const cooldown=await app.inject({method:'POST',url:'/api/access/unlock',headers,payload:{pin:'123456'}});
 assert.equal(cooldown.statusCode,429);assert.ok(Number(cooldown.headers['retry-after'])>0);
});
test('access endpoints bypass financial dataset guards',async t=>{
 const {app,headers,db}=await fixture(t);
 await app.ready(); initializeReplica(db);enrollReplica(db,{datasetId:'test',generationId:'one'},createBackup(db,{staleDays:7,priceDateGapDays:7}));blockReplica(db,'Conflict',{kind:'records'},[]);
 const stale={...headers,'x-dataset-generation':'stale'};
 const status=await app.inject({url:'/api/access/status',headers:stale});assert.equal(status.statusCode,200);assert.equal(status.headers['x-dataset-generation'],undefined);
 assert.equal((await app.inject({method:'POST',url:'/api/access/lock',headers:stale,payload:{}})).statusCode,200);
 assert.equal((await app.inject({method:'POST',url:'/api/access/unlock',headers:stale,payload:{pin:'123456'}})).statusCode,200);
});


test('listener host policy accepts the default HTTP port after URL normalization',async t=>{
 const {listenerHosts}=await import('../apps/api/src/access-http.ts');
 const dir=mkdtempSync(join(tmpdir(),'default-host-')),db=openDatabase(':memory:');
 const access=createAppAccess({statePath:join(dir,'state.json')});
 const app=buildApp({db,access,allowedHosts:listenerHosts('http://127.0.0.1:80')});
 t.after(async()=>{await app.close();db.close();rmSync(dir,{recursive:true,force:true});});
 for(const host of ['127.0.0.1','localhost']) {
  assert.equal((await app.inject({url:'/api/health',headers:{host}})).statusCode,200);
  assert.equal((await app.inject({url:'/api/accounts',headers:{host}})).statusCode,401);
 }
 assert.equal((await app.inject({url:'/api/health',headers:{host:'evil.example'}})).statusCode,403);
});
