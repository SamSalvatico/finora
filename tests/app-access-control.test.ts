import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,statSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAppAccess} from '../apps/api/src/access.ts';
import {issueLocalAccessCapability} from '../apps/api/src/access-control.ts';
import {openDatabase} from '@financial-life/data/node/db';
import {createBackup} from '@financial-life/data/node/backups';
import {archiveReplica,recoveryCopies} from '../packages/sync/src/replica-store.ts';
import {createDesktopSync} from '../apps/api/src/sync/desktop.ts';
import {buildApp} from '../apps/api/src/app.ts';
function fixture(t:{after:(fn:()=>void)=>void}, adjustTime:(time:number,statePath:string)=>number = time=>time) {
 const dir=mkdtempSync(join(tmpdir(),'owner with spaces-')),databasePath=join(dir,'financial life.sqlite');
 const statePath=databasePath+'.access/state.json';let time=Date.now();
 const access=createAppAccess({statePath,now:()=>adjustTime(time,statePath)});access.startLocalControl('http://127.0.0.1:3000',['http://localhost:5173']);
 t.after(()=>{access.close();rmSync(dir,{recursive:true,force:true});});
 return {dir,databasePath,statePath,access,setTime:(value:number)=>{time=value;}};
}
const token=(url:string)=>new URLSearchParams(new URL(url).hash.slice(1)).get('capability')!;
test('browser cannot issue a setup capability',async t=>{
 const f=fixture(t),db=openDatabase(':memory:'),app=buildApp({db,access:f.access});
 t.after(async()=>{await app.close();db.close();});
 for(const path of ['/api/access/issue','/api/access/recover'])assert.equal((await app.inject({method:'POST',url:path,payload:{}})).statusCode,401);
 const r=await app.inject({method:'POST',url:'/api/access/setup',headers:{origin:'http://localhost:80'},payload:{capability:'a'.repeat(64),purpose:'setup',pin:'123456',confirmation:'123456'}});
 assert.equal(r.statusCode,403);assert.equal(f.access.configured(),false);
});
test('capability is purpose process and expiry bound',async t=>{
 const f=fixture(t);
 const url=await issueLocalAccessCapability({databasePath:f.databasePath,purpose:'setup',uiOrigin:'http://localhost:5173'}),cap=token(url);
 assert.equal(new URL(url).origin,'http://localhost:5173');
 assert.equal(readFileSync(f.databasePath+'.access/capability.json','utf8').includes(cap),false);
 assert.equal(statSync(f.databasePath+'.access/runtime.json').mode&0o777,0o600);
 assert.equal(statSync(f.databasePath+'.access').mode&0o777,0o700);
 await assert.rejects(issueLocalAccessCapability({databasePath:f.databasePath,purpose:'setup',uiOrigin:'http://evil.example'}));
 await assert.rejects(f.access.completeSetup(cap,'recover','123456','123456'),{status:403});
 f.setTime(JSON.parse(readFileSync(f.databasePath+'.access/capability.json','utf8')).expiresAt);
 await assert.rejects(f.access.completeSetup(cap,'setup','123456','123456'),{status:403});
 f.access.close();f.access.startLocalControl('http://127.0.0.1:3000',[]);
 await assert.rejects(f.access.completeSetup(cap,'setup','123456','123456'),{status:403});
});
test('only one concurrent setup consumes a capability',async t=>{
 const f=fixture(t),cap=token(await issueLocalAccessCapability({databasePath:f.databasePath,purpose:'setup'}));
 const results=await Promise.allSettled([f.access.completeSetup(cap,'setup','123456','123456'),f.access.completeSetup(cap,'setup','123456','123456')]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 await assert.rejects(f.access.completeSetup(cap,'setup','123456','123456'),{status:403});
 await assert.rejects(issueLocalAccessCapability({databasePath:f.databasePath,purpose:'setup'}));
});
test('a PIN saved at link expiry still returns its unlock session', async t => {
 const f = fixture(t, (time, statePath) => time + (existsSync(statePath) ? 1 : 0));
 const capability = token(await issueLocalAccessCapability({databasePath: f.databasePath, purpose: 'setup'}));
 const {expiresAt} = JSON.parse(readFileSync(f.databasePath + '.access/capability.json', 'utf8'));
 f.setTime(expiresAt - 1);

 const session = await f.access.completeSetup(capability, 'setup', '123456', '123456');

 assert.equal(f.access.configured(), true);
 assert.equal(f.access.status(session.token).unlocked, true);
});
test('recovery preserves data and revokes all sessions',async t=>{
 const f=fixture(t),db=openDatabase(f.databasePath);
 t.after(()=>db.close());
 db.exec("INSERT INTO accounts(id,name,institution,kind) VALUES('retained','Synthetic account','Bank','bank')");
 await f.access.completeSetup(token(await issueLocalAccessCapability({databasePath:f.databasePath,purpose:'setup'})),'setup','123456','123456');
 const a=await f.access.unlock('123456'),b=await f.access.unlock('123456');
 const cap=token(await issueLocalAccessCapability({databasePath:f.databasePath,purpose:'recover'}));
 const historyPath=f.databasePath+'.access/events.json';assert.equal(existsSync(historyPath),false);
 assert.equal(f.access.status(a.token).unlocked,false);await assert.rejects(f.access.unlock('123456'));assert.equal(f.access.status(b.token).unlocked,false);
 const next=await f.access.completeSetup(cap,'recover','654321','654321');
 assert.equal(f.access.status(next.token).unlocked,true);
 const events=JSON.parse(readFileSync(historyPath,'utf8'));
 assert.deepEqual(events,[{type:'pin_recovered',at:new Date(events[0].at).toISOString()}]);
 assert.equal(statSync(historyPath).mode&0o777,0o600);
 const backup=createBackup(db,{staleDays:7,priceDateGapDays:7});
 assert.equal(backup.data.accounts[0].name,'Synthetic account');
 const sync=createDesktopSync(db);
 archiveReplica(db,backup);
 const syncBackup=sync.exportRecovery(recoveryCopies(db)[0]!.id);
 for(const exported of [backup,syncBackup])assert.doesNotMatch(JSON.stringify(exported),/pin_recovered|events\.json/);
 f.access.close();assert.equal(existsSync(f.databasePath+'.access/runtime.json'),false);
 await assert.rejects(issueLocalAccessCapability({databasePath:f.databasePath,purpose:'recover'}));
});


test('status observes recovery before reporting recoveryRequired',async t=>{
 const f=fixture(t),db=openDatabase(':memory:'),app=buildApp({db,access:f.access});
 t.after(async()=>{await app.close();db.close();});await f.access.replaceCredential('123456','123456');
 await issueLocalAccessCapability({databasePath:f.databasePath,purpose:'recover'});
 const response=await app.inject('/api/access/status');assert.equal(response.statusCode,200);assert.equal(response.json().recoveryRequired,true);
});
