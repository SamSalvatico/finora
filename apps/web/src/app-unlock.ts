export type UnlockSnapshot = {
 mode:'loading'|'setup'|'locked'|'unlocked'|'error';covered:boolean;visible:boolean;busy:boolean;error:string;retryAt:number;
 setupAuthorized:boolean;recoveryRequired:boolean;lockPending:boolean;
};
type Notification='lock'|'unlock'|{kind:'lock-pending'|'lock-confirmed';intent:string};
type Status={validForMs?:number;leaseUntil?:number;configured?:boolean;recoveryRequired?:boolean;retryAt?:number;unlocked:boolean;csrf?:string;proof?:string;requestProof?:string;lockRef?:string;lockConfirmed?:boolean};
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
 const proofKey='financial-life-session-proof';
 let memoryProof:string|undefined;
 function readProof() {
  if(memoryProof)return memoryProof;
  try {return localStorage.getItem(proofKey)??undefined;}catch{return;}
 }
 function saveProof(proof:string) {
  memoryProof=proof;
  try {localStorage.setItem(proofKey,proof);if(localStorage.getItem(proofKey)===proof)memoryProof=undefined;}catch{}
 }
 const lockKey='financial-life-pending-lock';
 // This session cookie records lock intent only; it cannot authorize API access.
 const lockCookie='financial_life_pending_lock_'+(typeof location==='undefined'?'default':location.port||'default');
 function cookieIntent():string|undefined {
  try {return document.cookie.split(';').map(part=>part.trim()).find(part=>part.startsWith(lockCookie+'='))?.slice(lockCookie.length+1)||undefined;}catch{return;}
 }
 function saveCookieIntent(value:string|undefined) {
  try {document.cookie=lockCookie+'='+(value??'')+'; Path=/; SameSite=Strict'+(value?'':'; Max-Age=0');return cookieIntent()===value;}catch{return false;}
 }
 let pendingLock:string|undefined,persistedLock=false;
 function lockIntent() {
  if(typeof window==='undefined')return pendingLock;
  if(pendingLock&&!persistedLock)return pendingLock;
  try {pendingLock=cookieIntent()||localStorage.getItem(lockKey)||undefined;return pendingLock;}catch{pendingLock=cookieIntent()||pendingLock;return pendingLock;}
 }
 function saveLockIntent(value:string) {
  pendingLock=value;persistedLock=false;
  if(typeof window!=='undefined'){
   try {localStorage.setItem(lockKey,value);persistedLock=true;}catch{}
   if(saveCookieIntent(value))persistedLock=true;
  }
 }
 function clearLockIntent(value:string|undefined) {
  if(lockIntent()!==value)return;
  pendingLock=undefined;persistedLock=false;
  if(cookieIntent()===value)saveCookieIntent(undefined);
  if(typeof window!=='undefined')try {if(localStorage.getItem(lockKey)===value)localStorage.removeItem(lockKey);}catch{}
 }
 const monotonic=ports.now??(()=>performance.now());
 function withSessionChange<T>(work:()=>Promise<T>) {
  return globalThis.navigator?.locks?.request('financial-life-session',work)??work();
 }
 let leaseUntil=0,leaseTimer:ReturnType<typeof setTimeout>|undefined,presenceRequest:AbortController|undefined;
 let visible=ports.visible(),epoch=0,operation=0,csrf:string|undefined,activity=false;
 let activeProof:string|undefined,lockRef:string|undefined,submitting=false;
 let state:UnlockSnapshot={mode:'loading',covered:true,visible,busy:false,error:'',retryAt:0,setupAuthorized:!!setup,recoveryRequired:false,lockPending:!!lockIntent()};
 const listeners=new Set<()=>void>();
 function update(change:Partial<UnlockSnapshot>) {
  const next={...state,...change,visible};next.lockPending=!!lockIntent();next.covered=next.mode!=='unlocked'||!visible||next.lockPending;
  if(next.covered!==state.covered)epoch++;
  state=next;listeners.forEach(listener=>listener());
 }
 function invalidate(){operation++;epoch++;csrf=undefined;activeProof=undefined;clearTimeout(leaseTimer);presenceRequest?.abort();presenceRequest=undefined;update({mode:'locked',busy:false,error:''});}
 function watchLease() {
  clearTimeout(leaseTimer);
  leaseTimer=setTimeout(()=>{if(monotonic()>=leaseUntil)invalidate();else watchLease();},Math.max(1,leaseUntil-monotonic()));
  leaseTimer.unref?.();
 }
 function apply(status:Status) {
  clearTimeout(leaseTimer);
  const proof=status.proof??status.requestProof;
  if(status.unlocked&&(!proof||proof!==readProof())){invalidate();return;}
  if(status.unlocked){leaseUntil=status.leaseUntil!;if(monotonic()>=leaseUntil){invalidate();return;}watchLease();}
  if(activeProof!==proof)epoch++;
  activeProof=status.unlocked?proof:undefined;
  lockRef=status.unlocked?status.lockRef:undefined;
  csrf=status.unlocked?status.csrf:undefined;
  update({mode:status.unlocked?'unlocked':setup||status.configured===false?'setup':'locked',retryAt:status.retryAt??0,error:'',recoveryRequired:!!status.recoveryRequired,setupAuthorized:!!setup});
 }
 async function transport(path:string,body?:unknown,keepalive=false,requestCsrf=csrf,signal?:AbortSignal,requestProof=readProof()):Promise<Status> {
  const started=monotonic();
  if(path==='setup'||path==='unlock')requestProof=undefined;
  const response=await ports.fetch('/api/access/'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',keepalive,signal,
   headers:{...(requestProof?{'x-app-proof':requestProof}:{}),...(body===undefined?{}:{'content-type':'application/json',...(requestCsrf?{'x-app-csrf':requestCsrf}:{})})},body:body===undefined?undefined:JSON.stringify(body)});
  const value=await response.json();
  if(!response.ok)throw Object.assign(new Error(value.errors?.map((e:{message:string})=>e.message).join('; ')||'App access is unavailable'),{code:value.code,status:response.status});
  return {...value,requestProof,leaseUntil:started+Math.max(0,Math.min(30000,value.validForMs??30000))};
 }
 async function retryLock() {
  const intent=lockIntent();
  if(!intent)return true;
  invalidate();
  const currentOperation=operation;
  try {
   return await withSessionChange(async()=>{
    if(currentOperation!==operation||lockIntent()!==intent)return false;
    const status=await transport('status');
    if(currentOperation!==operation||lockIntent()!==intent)return false;
    const result=await transport('lock',{lockRef:intent},false,status.csrf,undefined,status.requestProof);
    if(currentOperation!==operation)return false;
    if(!result.lockConfirmed)throw Error('Lock confirmation is unavailable');
    clearLockIntent(intent);update({mode:'locked',error:''});notify({kind:'lock-confirmed',intent});return true;
   });
  }catch {
   if(currentOperation!==operation)return false;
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
  // Server durations are measured with elapsed time, independent of financial dates.
  if(state.mode==='unlocked'&&(monotonic()>=leaseUntil||activeProof!==readProof()))invalidate();
  return !lockIntent()&&state.mode==='unlocked'&&visible&&ports.visible()?epoch:null;
 }
 async function presence(keepalive=false) {
  if(lockIntent()){await retryLock();return;}
  if(state.mode!=='unlocked' || !csrf || state.busy)return;
  if(presenceRequest){if(visible)return;presenceRequest.abort();}
  const pendingRequest=new AbortController();presenceRequest=pendingRequest;
  const stamp=operation,pendingActivity=activity;activity=false;
  try {const status=await transport('presence',{tabId:ports.tabId,visible,activity:visible&&pendingActivity},keepalive,csrf,pendingRequest.signal,activeProof);if(stamp===operation)apply(status);}
  catch(error) {if(stamp===operation&&!pendingRequest.signal.aborted){invalidate();update({error:(error as Error).message});}}
  finally {if(presenceRequest===pendingRequest)presenceRequest=undefined;}
 }
 function notify(kind:Notification) {if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('app-access-notification',{detail:kind}));}
 async function submit(kind:'setup'|'unlock'|'pin',body:Record<string,string>) {
  if(submitting || state.busy || !visible || !ports.visible())return false;
  if(kind==='setup'&&!setup){update({error:'Open PIN setup from the local launcher or command.'});return false;}
  if(lockIntent())return false;
  submitting=true;
  const stamp=++operation;update({busy:true,error:''});
  try {
   const complete=async()=>{
    if(stamp!==operation||lockIntent())return false;
    const status=await transport(kind,kind==='setup'?{...body,...setup}:body);
    if(stamp!==operation||lockIntent()||!visible||!ports.visible())return false;
    if(kind==='setup')setup=undefined;
    if(kind==='pin'){invalidate();notify('lock');return true;}
    if(!status.unlocked||!status.proof)return false;
    saveProof(status.proof);apply(status);notify('unlock');return true;
   };
   return await withSessionChange(complete);
  }catch(error) {
   if(stamp===operation){
    const e=error as Error&{status?:number};
    if(kind==='setup'&&e.status===403){setup=undefined;update({setupAuthorized:false});}
    update({error:e.message});
    // Status owns the shared cooldown; this request does not wait behind financial access.
    try {const status=await transport('status');if(stamp===operation){apply(status);update({error:e.message});}}catch{}
   }
   return false;
  }finally {submitting=false;if(stamp===operation)update({busy:false});}
 }
 return {
  snapshot:()=>state,subscribe(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};},
  initialize,refresh:initialize,requestEpoch,csrf:()=>csrf,proof:()=>activeProof,invalidate,
  receiveNotification(value:Notification) {
   if(typeof value==='object'&&value.kind==='lock-pending') {
    saveLockIntent(value.intent);invalidate();void retryLock();
   }else if(typeof value==='object'&&value.kind==='lock-confirmed') {
    clearLockIntent(value.intent);invalidate();void initialize();
   }else if(value==='lock'){invalidate();void initialize();}
   else if(value==='unlock'&&!state.busy){invalidate();void initialize();}
  },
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
   if(!lockRef)return false;
   const intent=lockRef;saveLockIntent(intent);invalidate();notify({kind:'lock-pending',intent});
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
