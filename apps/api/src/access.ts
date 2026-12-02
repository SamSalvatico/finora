import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdirSync, chmodSync, readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { dirname } from 'node:path';
import { createSessions } from './access-sessions.ts';
import { DomainError } from '@financial-life/domain/contracts';

const N = 131072, r = 8, p = 1;
type Credential = {version:1; salt:string; key:string; N:number; r:number; p:number; failures:number; retryAt:number};
export const accessError = (message:string, status=401, code='app_locked') => new DomainError(message,status,undefined,code);
function derive(pin:string,salt:string):Promise<Buffer> {
  return new Promise((resolve,reject) => scrypt(pin,Buffer.from(salt,'hex'),32,{N,r,p,maxmem:256*1024*1024},(error,key)=>error?reject(error):resolve(key)));
}
function validState(s:Credential) {
  return s?.version===1 && /^[a-f0-9]{32}$/.test(s.salt) && /^[a-f0-9]{64}$/.test(s.key) &&
    s.N===N && s.r===r && s.p===p && Number.isInteger(s.failures) && s.failures>=0 && s.failures<=5 &&
    Number.isSafeInteger(s.retryAt) && s.retryAt>=0;
}
export function createAppAccess({statePath, now=Date.now}:{statePath:string;now?:()=>number}) {
  const sessions=createSessions({now});
  let state:Credential|undefined, corrupt=false, revision=0;
  try { state=JSON.parse(readFileSync(statePath,'utf8')); if(!validState(state!)) throw Error(); }
  catch(error) { if((error as NodeJS.ErrnoException).code!=='ENOENT') corrupt=true; state=undefined; }
  let queue:Promise<unknown>=Promise.resolve();
  function serialized<T>(work:()=>Promise<T>):Promise<T> {
    const result=queue.then(work); queue=result.catch(()=>{}); return result;
  }
  function persist(next:Credential) {
    const temporary=`${statePath}.${randomBytes(8).toString('hex')}.tmp`;
    try {
      mkdirSync(dirname(statePath),{recursive:true,mode:0o700});
      chmodSync(dirname(statePath),0o700);
      writeFileSync(temporary,JSON.stringify(next),{mode:0o600,flag:'wx'});
      renameSync(temporary,statePath);
      state=next; corrupt=false;
    } catch { corrupt=true; try {unlinkSync(temporary);} catch {} throw accessError('Local access state is unavailable',503,'access_unavailable'); }
  }
  function current(stamp:number) {
    if(stamp!==revision) throw accessError('App access changed. Unlock again.');
  }
  async function verify(pin:string,stamp:number) {
    current(stamp);
    if(!state || corrupt) throw accessError('Use local PIN setup or recovery');
    if(state.retryAt>now()) throw accessError('Wait before trying the PIN again',429,'pin_cooldown');
    const saved=state;
    const key=/^\d{6}$/.test(pin)?await derive(pin,saved.salt):undefined;
    current(stamp);
    const ok=key && timingSafeEqual(key,Buffer.from(saved.key,'hex'));
    const failures=ok?0:(saved.retryAt && saved.retryAt<=now()?0:saved.failures)+1;
    persist({...saved,failures,retryAt:failures>=5?now()+30000:0});
    if(!ok) throw accessError('PIN is incorrect',401,'invalid_pin');
  }
  async function replace(pin:string,confirmation:string,stamp:number) {
    if(!/^\d{6}$/.test(pin) || pin!==confirmation) throw accessError('Enter and confirm a six-digit PIN',422,'invalid_pin');
    const salt=randomBytes(16).toString('hex');
    const key=await derive(pin,salt);
    current(stamp);
    persist({version:1,salt,key:key.toString('hex'),N,r,p,failures:0,retryAt:0});
  }
  return {
    ...sessions,
    async unlock(pin:string) { const stamp=revision; return serialized(async()=>{await verify(pin,stamp);current(stamp);return sessions.issue();}); },
    async verifySensitive(token:string,pin:string|undefined) {
      sessions.require(token);
      if(pin===undefined)throw accessError('Confirm this action with your PIN',409,'pin_required');
      const stamp=revision;
      return serialized(async()=>{sessions.require(token);await verify(pin,stamp);current(stamp);sessions.require(token);});
    },
    async changePin(token:string,currentPin:string,next:string,confirmation:string) {
      sessions.require(token); const stamp=++revision;
      return serialized(async()=>{sessions.require(token);await verify(currentPin,stamp);sessions.require(token);await replace(next,confirmation,stamp);sessions.revokeAll();});
    },
    configured:()=>!!state && !corrupt,
    recoveryRequired:()=>corrupt,
    retryAt:()=>state?.retryAt||0,
    verifyPin(pin:string) { const stamp=revision; return serialized(()=>verify(pin,stamp)); },
    replaceCredential(pin:string,confirmation:string) { const stamp=++revision; return serialized(async()=>{await replace(pin,confirmation,stamp);sessions.revokeAll();}); },
  };
}
export type AppAccess = ReturnType<typeof createAppAccess>;
