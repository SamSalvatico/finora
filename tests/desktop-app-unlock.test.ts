import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDesktopUnlock} from '../apps/web/src/app-unlock.ts';
const proof='a'.repeat(64),lockRef='b'.repeat(64);
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json'}});
function fixture() {
 let unlocked=false,visible=true;const calls:{path:string;body:any;headers:Headers}[]=[];
 const fetcher=(async(path:string,init?:RequestInit)=>{
  const headers=new Headers(init?.headers),body=init?.body?JSON.parse(String(init.body)):undefined;calls.push({path,body,headers});
  if(path.endsWith('/unlock'))unlocked=body.pin==='123456';
  if(path.endsWith('/lock')){unlocked=false;return json({unlocked:false,lockConfirmed:true});}
  if(path.endsWith('/pin'))unlocked=false;
  const issued=path.endsWith('/unlock')&&unlocked;
  const authorized=unlocked&&(issued||headers.get('x-app-proof')===proof);
  return json({configured:true,recoveryRequired:false,retryAt:0,unlocked:authorized,...(issued?{proof}:{}),...(authorized?{lockRef,csrf:'csrf-from-server',expiresAt:43201000,idleExpiresAt:301000,hiddenExpiresAt:31000}:{})});
 }) as typeof fetch;
 const create=()=>createDesktopUnlock({fetch:fetcher,visible:()=>visible,now:()=>1000,tabId:'tab'});
 return {create,calls,setVisible:(value:boolean)=>{visible=value;}};
}
test('server status controls first mount and reload',async t=>{
 const storage=new Map<string,string>();
 t.mock.getter(globalThis,'localStorage',()=>({getItem:(key:string)=>storage.get(key)??null,setItem:(key:string,value:string)=>storage.set(key,value)}));
 const f=fixture(),first=f.create();assert.equal(first.requestEpoch(),null);await first.initialize();assert.equal(first.snapshot().mode,'locked');
 await first.unlock('123456');assert.equal(first.snapshot().covered,false);assert.equal(first.csrf(),'csrf-from-server');
 const reload=f.create();assert.equal(reload.snapshot().covered,true);await reload.initialize();assert.notEqual(reload.requestEpoch(),null);
 await first.lockAll();await reload.initialize();assert.equal(reload.requestEpoch(),null);
});
test('old browser PIN storage cannot grant access',async t=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>JSON.stringify({verifier:'old',pin:'123456'}),setItem:()=>{throw Error('Do not write browser credentials');}}});
 t.after(()=>{if(original)Object.defineProperty(globalThis,'localStorage',original);else Reflect.deleteProperty(globalThis,'localStorage');});
 const app=fixture().create();await app.initialize();assert.equal(app.snapshot().mode,'locked');assert.equal(app.requestEpoch(),null);
});
test('visibility requires server confirmation and presence separates activity',async()=>{
 const f=fixture(),app=f.create();await app.initialize();await app.unlock('123456');const epoch=app.requestEpoch();
 f.setVisible(false);app.setVisible(false);assert.equal(app.requestEpoch(),null);
 f.setVisible(true);app.setVisible(true);assert.equal(app.requestEpoch(),null);await app.initialize();assert.notEqual(app.requestEpoch(),epoch);
 app.noteActivity();await app.presence();await app.presence();
 const reports=f.calls.filter(c=>c.path.endsWith('/presence'));assert.equal(reports.at(-2)!.body.activity,true);assert.equal(reports.at(-1)!.body.activity,false);
});
test('hiding during unlock cannot reveal a late response',async()=>{
 let release!:(r:Response)=>void;
 const app=createDesktopUnlock({fetch:(()=>new Promise<Response>(r=>release=r)) as typeof fetch,visible:()=>true,tabId:'one'});
 const pending=app.unlock('123456');app.setVisible(false);release(json({configured:true,unlocked:true,csrf:'value',proof,lockRef}));await pending;
 assert.equal(app.requestEpoch(),null);assert.equal(app.snapshot().covered,true);
});

test('a stale unlock response cannot replace a newer proof',async t=>{
 let saved:string|null=null,release!:(response:Response)=>void;
 t.mock.getter(globalThis,'localStorage',()=>({getItem:()=>saved,setItem:(_key:string,proof:string)=>{saved=proof;}}));
 const app=createDesktopUnlock({fetch:(()=>new Promise<Response>(resolve=>{release=resolve;})) as typeof fetch,visible:()=>true,tabId:'stale-unlock'});
 const pending=app.unlock('123456');
 app.invalidate();
 const newer='c'.repeat(64);saved=newer;
 release(json({unlocked:true,csrf:'older',proof,lockRef}));
 assert.equal(await pending,false);
 assert.equal(saved,newer);
 assert.equal(app.requestEpoch(),null);
});

test('an already open tab consumes a new recovery fragment before revealing data',async t=>{
 const locationDescriptor=Object.getOwnPropertyDescriptor(globalThis,'location'),historyDescriptor=Object.getOwnPropertyDescriptor(globalThis,'history');
 const f=fixture(),app=f.create();await app.initialize();
 let removed=false;
 Object.defineProperty(globalThis,'location',{configurable:true,value:new URL('http://localhost/#capability='+ 'a'.repeat(64)+'&purpose=recover')});
 Object.defineProperty(globalThis,'history',{configurable:true,value:{replaceState:()=>{removed=true;}}});
 t.after(()=>{if(locationDescriptor)Object.defineProperty(globalThis,'location',locationDescriptor);else Reflect.deleteProperty(globalThis,'location');if(historyDescriptor)Object.defineProperty(globalThis,'history',historyDescriptor);else Reflect.deleteProperty(globalThis,'history');});
 await app.initialize();assert.equal(removed,true);assert.equal(app.snapshot().setupAuthorized,true);assert.equal(app.snapshot().mode,'setup');
});

test('financial calendar clock changes cannot expire an API-confirmed session',async t=>{
 const serverNow=Date.now();
 t.mock.method(Date,'now',()=>serverNow+31*86400000);
 const performanceDescriptor=Object.getOwnPropertyDescriptor(globalThis,'performance')!;
 Object.defineProperty(globalThis,'performance',{configurable:true,value:{timeOrigin:serverNow+31*86400000,now:()=>1000}});
 t.after(()=>Object.defineProperty(globalThis,'performance',performanceDescriptor));
 const app=createDesktopUnlock({fetch:(async()=>json({configured:true,unlocked:true,csrf:'server',proof,lockRef,expiresAt:serverNow+43200000,idleExpiresAt:serverNow+300000,hiddenExpiresAt:serverNow+30000})) as typeof fetch,visible:()=>true,tabId:'calendar'});
 await app.unlock('123456');assert.notEqual(app.requestEpoch(),null);
});


test('failed lock delivery stays covered across refresh and retries revocation',async()=>{
 let unlocked=true,offline=true;
 const app=createDesktopUnlock({tabId:'lock-retry',visible:()=>true,fetch:(async(path,init)=>{
  if(String(path).endsWith('/lock')) {
   if(offline)throw Error('offline');
   assert.equal(new Headers(init?.headers).get('x-app-csrf'),'server-csrf');
   unlocked=false;return json({unlocked:false,lockConfirmed:true});
  }
  return json({configured:true,unlocked,...(unlocked?{csrf:'server-csrf',lockRef,...(String(path).endsWith('/unlock')?{proof}:{})}:{})});
 }) as typeof fetch});
 await app.unlock('123456');
 assert.equal(await app.lockAll(),false);
 await app.initialize();
 assert.equal(app.requestEpoch(),null);
 assert.equal(app.snapshot().covered,true);
 offline=false;
 await app.initialize();
 assert.equal(unlocked,false);
 assert.equal(app.requestEpoch(),null);
});

test('pending lock survives reload and shared tabs clear the same intent',async t=>{
 const descriptors=new Map(['window','localStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 const storage=new Map<string,string>();
 Object.defineProperty(globalThis,'window',{configurable:true,value:new EventTarget()});
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>storage.get(key)??null,setItem:(key:string,value:string)=>storage.set(key,value),removeItem:(key:string)=>storage.delete(key)}});
 t.after(()=>{for(const [key,value] of descriptors){if(value)Object.defineProperty(globalThis,key,value);else Reflect.deleteProperty(globalThis,key);}});
 let unlocked=true,offline=true;
 const create=()=>createDesktopUnlock({tabId:crypto.randomUUID(),visible:()=>true,fetch:(async(path)=>{
  if(String(path).endsWith('/lock')){if(offline)throw Error('offline');unlocked=false;return json({unlocked:false,lockConfirmed:true});}
  if(String(path).endsWith('/unlock'))unlocked=true;
  return json({configured:true,unlocked,...(unlocked?{csrf:'server',lockRef,...(String(path).endsWith('/unlock')?{proof}:{})}:{})});
 }) as typeof fetch});
 const first=create();await first.unlock('123456');await first.lockAll();
 const reload=create();await reload.initialize();assert.equal(reload.requestEpoch(),null);
 offline=false;await reload.initialize();assert.equal(unlocked,false);
 await reload.unlock('123456');await first.initialize();
 assert.notEqual(first.requestEpoch(),null);
 assert.equal(unlocked,true);
});

test('a full storage quota cannot discard pending lock intent',async t=>{
 const descriptors=new Map(['window','localStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 Object.defineProperty(globalThis,'window',{configurable:true,value:new EventTarget()});
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null,setItem:()=>{throw new DOMException('Full','QuotaExceededError');},removeItem:()=>{}}});
 t.after(()=>{for(const [key,value] of descriptors){if(value)Object.defineProperty(globalThis,key,value);else Reflect.deleteProperty(globalThis,key);}});
 let unlocked=true,offline=true;
 const app=createDesktopUnlock({tabId:'quota',visible:()=>true,fetch:(async(path)=>{
  if(String(path).endsWith('/lock')){if(offline)throw Error('offline');unlocked=false;return json({unlocked:false,lockConfirmed:true});}
  return json({configured:true,unlocked,...(unlocked?{csrf:'server',lockRef,...(String(path).endsWith('/unlock')?{proof}:{})}:{})});
 }) as typeof fetch});
 await app.unlock('123456');assert.equal(await app.lockAll(),false);
 await app.initialize();assert.equal(app.requestEpoch(),null);
 offline=false;await app.initialize();assert.equal(unlocked,false);
});

test('server lease covers records while presence stalls despite a calendar clock jump',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let elapsed=0;
 const app=createDesktopUnlock({tabId:'lease',now:()=>elapsed,visible:()=>true,fetch:(async(path)=>{
  if(String(path).endsWith('/presence'))return new Promise<Response>(()=>{});
  return json({configured:true,unlocked:true,csrf:'server',lockRef,proof,validForMs:30000});
 }) as typeof fetch});
 await app.unlock('123456');void app.presence();
 t.mock.method(Date,'now',()=>Date.UTC(2035,0,1));
 elapsed=29999;t.mock.timers.tick(29999);assert.equal(app.snapshot().covered,false);
 elapsed=30000;t.mock.timers.tick(1);assert.equal(app.snapshot().covered,true);
 assert.equal(app.requestEpoch(),null);
});

test('a late status cannot reveal an already expired server lease',async()=>{
 let elapsed=0,release!:(r:Response)=>void;
 const app=createDesktopUnlock({tabId:'late-status',now:()=>elapsed,visible:()=>true,fetch:(()=>new Promise<Response>(r=>release=r)) as typeof fetch});
 const loading=app.unlock('123456');elapsed=30001;
 release(json({configured:true,unlocked:true,csrf:'server',lockRef,proof,validForMs:30000}));await loading;
 assert.equal(app.requestEpoch(),null);assert.equal(app.snapshot().covered,true);
});

test('presence coalesces polls without dropping an explicit hidden transition',async()=>{
 const reports:{body:{visible:boolean};signal:AbortSignal|null|undefined}[]=[];
 const app=createDesktopUnlock({tabId:'presence-order',visible:()=>true,fetch:(async(path,init)=>{
  if(String(path).endsWith('/presence')) {
   const body=JSON.parse(String(init?.body));reports.push({body,signal:init?.signal});
   if(body.visible)return new Promise<Response>(()=>{});
  }
  return json({configured:true,unlocked:true,csrf:'server',lockRef,proof,validForMs:30000});
 }) as typeof fetch});
 await app.unlock('123456');void app.presence();void app.presence();
 assert.equal(reports.length,1);
 app.setVisible(false);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(reports.length,2);assert.equal(reports[1].body.visible,false);
 assert.equal(reports[0].signal?.aborted,true);
 app.invalidate();
});
