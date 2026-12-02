import {randomBytes} from 'node:crypto';
import {DomainError} from '@financial-life/domain/contracts';
export type Presence={tabId:string;visible:boolean;activity:boolean};
export type Session={id:string;csrf:string};
export type SessionStatus={unlocked:boolean;validForMs?:number;csrf?:string;expiresAt?:number;idleExpiresAt?:number;hiddenExpiresAt?:number};
type Record={session:Session;created:number;activity:number;hiddenSince:number|undefined;tabs:Map<string,{visible:boolean;at:number}>};
export function createSessions({now=Date.now}:{now?:()=>number}={}) {
 const records=new Map<string,Record>();
 function deadlines(record:Record) {
   const visible=[...record.tabs.values()].filter(t=>t.visible);
   return {expiresAt:record.created+43200000,idleExpiresAt:record.activity+300000,
     hiddenExpiresAt:visible.length?Math.max(...visible.map(t=>t.at))+30000:(record.hiddenSince??record.created)+30000};
 }
 function get(token:string|undefined) {
   const record=token?records.get(token):undefined;
   if(!record)return;
   if(Object.values(deadlines(record)).some(deadline=>now()>=deadline)) {records.delete(token!);return;}
   return record;
 }
 function requireSession(token:string|undefined) {
   const record=get(token);if(!record)throw new DomainError('Unlock the app',401,undefined,'app_locked');return record.session;
 }
 function status(token:string|undefined):SessionStatus {
   const record=get(token);
   if(!record)return {unlocked:false};
   const limits=deadlines(record);
   return {unlocked:true,csrf:record.session.csrf,...limits,validForMs:Math.max(0,Math.min(...Object.values(limits))-now())};
 }
 return {
   issue() {const token=randomBytes(32).toString('hex'),session={id:randomBytes(32).toString('hex'),csrf:randomBytes(32).toString('hex')};
     records.set(token,{session,created:now(),activity:now(),hiddenSince:now(),tabs:new Map()});return {token,session};},
   require:requireSession,status,
   presence(token:string,input:Presence) {
     requireSession(token);const record=records.get(token)!;
     for(const [id,tab] of record.tabs)if(now()-tab.at>=30000)record.tabs.delete(id);
     const wasVisible=[...record.tabs.values()].some(t=>t.visible);
     record.tabs.set(input.tabId,{visible:input.visible,at:now()});
     if(input.visible)record.hiddenSince=undefined;
     else if(wasVisible && ![...record.tabs.values()].some(t=>t.visible))record.hiddenSince=now();
     if(input.visible && input.activity)record.activity=now();
     return status(token);
   },
   revoke(token:string){records.delete(token);},revokeAll(){records.clear();},
 };
}
