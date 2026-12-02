export type UnlockSnapshot = {
 mode:'loading'|'setup'|'locked'|'unlocked'|'error';covered:boolean;visible:boolean;busy:boolean;error:string;retryAt:number;
 setupAuthorized:boolean;recoveryRequired:boolean;lockPending:boolean;
};
type Status={configured?:boolean;recoveryRequired?:boolean;retryAt?:number;unlocked:boolean;csrf?:string;expiresAt?:number;idleExpiresAt?:number;hiddenExpiresAt?:number};
type Setup={capability:string;purpose:'setup'|'recover'};
function consumeSetupFragment():Setup|undefined {
 if(typeof location==='undefined' || !location.hash)return;
 const values=new URLSearchParams(location.hash.slice(1));
 if(!values.has('capability'))return;
 history.replaceState(null,'',location.pathname+location.search);
 const capability=values.get('capability')!,purpose=values.get('purpose');
 if(/^[a-f0-9]{64}$/.test(capability) && (purpose==='setup'||purpose==='recover'))return {capability,purpose};
}
export function createDesktopUnlock(ports:{fetch:typeof fetch;visible():boolean;now?:()=>number;tabId:string;setup?:Setup}) {
 let setup=ports.setup;
 const lockKey='financial-life-pending-lock';
 let pendingLock:string|undefined;
 function lockIntent() {
  if(typeof window==='undefined')return pendingLock;
  try {return localStorage.getItem(lockKey)||undefined;}catch{return pendingLock;}
 }
 function saveLockIntent(value:string) {
  pendingLock=value;
  if(typeof window!=='undefined')try {localStorage.setItem(lockKey,value);}catch{}
 }
 function clearLockIntent(value:string|undefined) {
  if(lockIntent()!==value)return;
  pendingLock=undefined;
  if(typeof window!=='undefined')try {localStorage.removeItem(lockKey);}catch{}
 }
 let visible=ports.visible(),epoch=0,operation=0,csrf:string|undefined,activity=false;
 let state:UnlockSnapshot={mode:'loading',covered:true,visible,busy:false,error:'',retryAt:0,setupAuthorized:!!setup,recoveryRequired:false,lockPending:!!lockIntent()};
 const listeners=new Set<()=>void>();
 function update(change:Partial<UnlockSnapshot>) {
  const next={...state,...change,visible};next.lockPending=!!lockIntent();next.covered=next.mode!=='unlocked'||!visible||next.lockPending;
  if(next.covered!==state.covered)epoch++;
  state=next;listeners.forEach(listener=>listener());
 }
 function invalidate(){operation++;epoch++;csrf=undefined;update({mode:'locked',busy:false,error:''});}
 function apply(status:Status) {
  csrf=status.unlocked?status.csrf:undefined;
  update({mode:status.unlocked?'unlocked':setup||status.configured===false?'setup':'locked',retryAt:status.retryAt??0,error:'',recoveryRequired:!!status.recoveryRequired,setupAuthorized:!!setup});
 }
 async function transport(path:string,body?:unknown,keepalive=false,requestCsrf=csrf):Promise<Status> {
  const response=await ports.fetch('/api/access/'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',keepalive,
   headers:body===undefined?{}:{'content-type':'application/json',...(requestCsrf?{'x-app-csrf':requestCsrf}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const value=await response.json();
  if(!response.ok)throw Object.assign(new Error(value.errors?.map((e:{message:string})=>e.message).join('; ')||'App access is unavailable'),{code:value.code,status:response.status});
  return value;
 }
 async function retryLock() {
  const intent=lockIntent();
  if(!intent)return true;
  invalidate();
  const currentOperation=operation;
  try {
   const status=await transport('status');
   if(currentOperation!==operation)return false;
   if(status.unlocked)await transport('lock',{},false,status.csrf);
   if(currentOperation!==operation)return false;
   clearLockIntent(intent);update({mode:'locked',error:''});notify('lock');return true;
  }catch(error) {
   // A rejected session is already revoked. Network and CSRF failures need a retry.
   if(currentOperation!==operation)return false;
   if((error as {status?:number;code?:string}).status===401 && (error as {code?:string}).code==='app_locked') {
    clearLockIntent(intent);update({mode:'locked',error:''});return true;
   }
   update({error:'Could not confirm locking. Keep this page covered and retry.'});return false;
  }
 }
 async function initialize() {
  const incoming=consumeSetupFragment();
  if(incoming){setup=incoming;invalidate();update({mode:'setup',setupAuthorized:true});}
  if(state.busy)return;
  if(lockIntent()){await retryLock();return;}
  const stamp=++operation;
  try {const status=await transport('status');if(stamp===operation)apply(status);}
  catch {if(stamp===operation)update({mode:'error',error:'Could not reach app protection. Retry, or use local PIN recovery.'});}
 }
 function requestEpoch():number|null {
  // The API owns expiry. Presence and protected-request rejection cover this tab.
  return !lockIntent()&&state.mode==='unlocked'&&visible&&ports.visible()?epoch:null;
 }
 async function presence(keepalive=false) {
  if(lockIntent()){await retryLock();return;}
  if(state.mode!=='unlocked' || !csrf || state.busy)return;
  const stamp=operation,pendingActivity=activity;activity=false;
  try {const status=await transport('presence',{tabId:ports.tabId,visible,activity:visible&&pendingActivity},keepalive);if(stamp===operation)apply(status);}
  catch(error) {if(stamp===operation){invalidate();update({error:(error as Error).message});}}
 }
 function notify(kind:'lock'|'unlock') {if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('app-access-notification',{detail:kind}));}
 async function submit(kind:'setup'|'unlock'|'pin',body:Record<string,string>) {
  if(state.busy || !visible || !ports.visible())return false;
  if(kind==='setup'&&!setup){update({error:'Open PIN setup from the local launcher or command.'});return false;}
  if(lockIntent() && !await retryLock())return false;
  const intent=lockIntent();
  const stamp=++operation;update({busy:true,error:''});
  try {
   const status=await transport(kind,kind==='setup'?{...body,...setup}:body);
   if(kind==='setup')setup=undefined;
   if(stamp!==operation || !visible || !ports.visible())return false;
   if(kind==='pin'){invalidate();notify('lock');}else {clearLockIntent(intent);apply(status);notify('unlock');}
   return true;
  }catch(error) {
   if(stamp===operation){
    const e=error as Error&{status?:number};
    if(kind==='setup'&&e.status===403){setup=undefined;update({setupAuthorized:false});}
    update({error:e.message});
    // Status owns the shared cooldown; this request does not wait behind financial access.
    try {const status=await transport('status');if(stamp===operation){apply(status);update({error:e.message});}}catch{}
   }
   return false;
  }finally {if(stamp===operation)update({busy:false});}
 }
 return {
  snapshot:()=>state,subscribe(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};},
  initialize,refresh:initialize,requestEpoch,csrf:()=>csrf,invalidate,
  noteActivity(){if(requestEpoch()!==null)activity=true;},presence,
  setVisible(value:boolean) {
   if(value===visible)return;operation++;visible=value;
   if(!value){update({busy:false});void presence(true);}
   else {update({mode:'loading'});void initialize();}
  },
  setup:(pin:string,confirmation:string)=>submit('setup',{pin,confirmation}),
  unlock:(pin:string)=>submit('unlock',{pin}),
  changePin:(currentPin:string,nextPin:string,confirmation:string)=>submit('pin',{currentPin,nextPin,confirmation}),
  async lockAll() {
   saveLockIntent(globalThis.crypto.randomUUID());invalidate();notify('lock');
   return retryLock();
  },
  waitForAccess(signal?:AbortSignal):Promise<void> {
   if(signal?.aborted)return Promise.reject(signal.reason);
   if(requestEpoch()!==null)return Promise.resolve();
   return new Promise((resolve,reject)=>{
    const finish=()=>{listeners.delete(check);signal?.removeEventListener('abort',abort);};
    const check=()=>{if(requestEpoch()!==null){finish();resolve();}};
    const abort=()=>{finish();reject(signal!.reason);};listeners.add(check);signal?.addEventListener('abort',abort,{once:true});check();
   });
  },
 };
}
export const appUnlock=createDesktopUnlock({fetch:(...args)=>fetch(...args),visible:()=>typeof document!=='undefined'&&document.visibilityState==='visible',tabId:globalThis.crypto.randomUUID(),setup:consumeSetupFragment()});
