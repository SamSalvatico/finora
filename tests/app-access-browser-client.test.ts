import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appUnlock} from '../apps/web/src/app-unlock.ts';
import {request} from '../apps/web/src/api.ts';
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status});
async function setup(t:{after:(fn:()=>void)=>void},financial:typeof fetch) {
 const oldFetch=globalThis.fetch,descriptor=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{configurable:true,value:{visibilityState:'visible'}});
 globalThis.fetch=(async(input,init)=>String(input).startsWith('/api/access/')?json({configured:true,unlocked:true,csrf:'server-csrf',proof:'a'.repeat(64)}):financial(input,init)) as typeof fetch;
 t.after(()=>{globalThis.fetch=oldFetch;if(descriptor)Object.defineProperty(globalThis,'document',descriptor);else Reflect.deleteProperty(globalThis,'document');appUnlock.invalidate();});
 appUnlock.setVisible(true);await appUnlock.unlock('123456');
}
test('401 locks before request waiters resume',async t=>{
 await setup(t,(async()=>json({code:'app_locked',errors:[{message:'Unlock'}]},401)) as typeof fetch);
 await assert.rejects(request('/api/accounts'),{code:'app_locked'});assert.equal(appUnlock.requestEpoch(),null);
 const abort=new AbortController(),waiting=appUnlock.waitForAccess(abort.signal);abort.abort();await assert.rejects(waiting);
});
test('late financial responses stay hidden',async t=>{
 let release!:(response:Response)=>void;await setup(t,(()=>new Promise<Response>(r=>release=r)) as typeof fetch);
 const pending=request('/api/accounts');await new Promise(r=>setImmediate(r));appUnlock.invalidate();release(json([{name:'Private'}]));
 await assert.rejects(pending,{code:'app_locked'});
});
test('confirmation never replays an unknown write',async t=>{
 let writes=0;await setup(t,(async(_input,init)=>{writes++;assert.equal(new Headers(init?.headers).get('x-app-csrf'),'server-csrf');assert.equal(new Headers(init?.headers).get('x-app-proof'),'a'.repeat(64));throw Error('Network outcome unknown');}) as typeof fetch);
 await assert.rejects(request('/api/accounts',{method:'POST',body:'{}'}),{code:'network'});
 appUnlock.invalidate();await appUnlock.initialize();assert.equal(writes,1);
});
