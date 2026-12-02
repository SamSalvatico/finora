import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSessions} from '../apps/api/src/access-sessions.ts';
import {createAppAccess} from '../apps/api/src/access.ts';
function clock() {let time=1000;return {now:()=>time,advance:(ms:number)=>{time+=ms;}};}
test('expires all-hidden session at 30000 ms',()=>{
 const c=clock(),s=createSessions(c),{token}=s.issue();
 s.presence(token,{tabId:'one',visible:true,activity:false});
 s.presence(token,{tabId:'two',visible:true,activity:false});
 s.presence(token,{tabId:'one',visible:false,activity:false});
 c.advance(5000);s.presence(token,{tabId:'two',visible:false,activity:false});
 c.advance(29999);assert.equal(s.status(token).unlocked,true);
 s.presence(token,{tabId:'two',visible:false,activity:false});
 c.advance(1);assert.equal(s.status(token).unlocked,false);
 assert.throws(()=>s.presence(token,{tabId:'one',visible:true,activity:true}));
});
test('polling never extends 300000 ms idle deadline',()=>{
 const c=clock(),s=createSessions(c),{token}=s.issue();
 for(let i=0;i<60;i++){s.presence(token,{tabId:'one',visible:true,activity:false});c.advance(5000);s.status(token);}
 assert.equal(s.status(token).unlocked,false);
});
test('expires active session at 43200000 ms',()=>{
 const c=clock(),s=createSessions(c),{token}=s.issue();
 for(let i=0;i<8640;i++){s.presence(token,{tabId:'one',visible:true,activity:true});c.advance(5000);}
 assert.equal(s.status(token).unlocked,false);
});
test('missed visible reports cannot keep a session alive',()=>{
 const c=clock(),s=createSessions(c),{token}=s.issue();
 s.presence(token,{tabId:'closed',visible:true,activity:true});
 c.advance(29999);assert.equal(s.status(token).unlocked,true);
 c.advance(1);assert.equal(s.status(token).unlocked,false);
});
test('independent tokens and revocation',()=>{
 const s=createSessions(),a=s.issue(),b=s.issue();
 assert.notEqual(a.token,a.session.csrf);assert.notEqual(a.session.csrf,b.session.csrf);
 s.revoke(a.token);assert.equal(s.status(a.token).unlocked,false);assert.equal(s.status(b.token).unlocked,true);
 s.revokeAll();assert.equal(s.status(b.token).unlocked,false);
});
test('PIN change revokes all profiles',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sessions-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const f={statePath:join(dir,'state.json')},a=createAppAccess(f);
 await a.replaceCredential('123456','123456');
 const first=await a.unlock('123456'),second=await a.unlock('123456');
 await a.changePin(first.token,'123456','654321','654321');
 assert.equal(a.status(first.token).unlocked,false);assert.equal(a.status(second.token).unlocked,false);
 const next=await a.unlock('654321');assert.equal(createAppAccess(f).status(next.token).unlocked,false);
});
test('credential replacement invalidates pending old unlock',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'race-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const a=createAppAccess({statePath:join(dir,'state.json')});
 await a.replaceCredential('123456','123456');
 const pending=a.unlock('123456'); const rejected=assert.rejects(pending);
 await new Promise(resolve=>setImmediate(resolve));
 await a.replaceCredential('654321','654321'); await rejected;
 await assert.rejects(a.unlock('123456')); await a.unlock('654321');
});

test('a stale closed tab cannot shorten another tab all-hidden grace',()=>{
 const c=clock(),s=createSessions(c),{token}=s.issue();
 s.presence(token,{tabId:'closed',visible:true,activity:false});
 c.advance(29000);s.presence(token,{tabId:'live',visible:true,activity:false});
 c.advance(1000);s.presence(token,{tabId:'live',visible:false,activity:false});
 c.advance(29999);assert.equal(s.status(token).unlocked,true);
 c.advance(1);assert.equal(s.status(token).unlocked,false);
});

test('expiry during slow sensitive verification prevents admission',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'expiry-admission-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const c=clock(),a=createAppAccess({statePath:join(dir,'state.json'),now:c.now});await a.replaceCredential('123456','123456');
 const {token}=await a.unlock('123456');const verification=a.verifySensitive(token,'123456'),rejection=assert.rejects(verification,{status:401,code:'app_locked'});
 await new Promise(resolve=>setImmediate(resolve));c.advance(30000);await rejection;assert.equal(a.status(token).unlocked,false);
});

test('status supplies a remaining server lease without browser clock assumptions',()=>{
 const c=clock(),sessions=createSessions(c),{token}=sessions.issue();
 c.advance(29999);assert.equal(sessions.status(token).validForMs,1);
 c.advance(1);assert.equal(sessions.status(token).unlocked,false);
});
