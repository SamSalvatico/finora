import type {FastifyInstance} from 'fastify';
import type {RouteOptions} from '../../routes.ts';
import {authorizeSession,bodySchema,requestOrigin,sessionCookie} from '../../access-http.ts';
import {accessError} from '../../access.ts';
export default async function(app:FastifyInstance,{access}:RouteOptions) {
 // Former clients persisted a UUID intent. Restarting into this version retired those sessions.
 const reference={type:'string',pattern:'^(?:[a-f0-9]{64}|[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$'};
 app.post('/api/access/lock',{bodyLimit:1024,schema:bodySchema({lockRef:reference})},async(r,reply)=>{
  const {lockRef}=r.body as {lockRef:string};
  const token=r.cookies[sessionCookie],origin=requestOrigin(r);
  if(access.isActiveAtOrigin(token,origin)) {
   authorizeSession(access,r);
   access.revoke(token!);
   reply.clearCookie(sessionCookie,{path:'/api'});
   // A concurrent unlock may have replaced the cookie. Wait for the older session to expire.
   return {unlocked:false,lockConfirmed:!access.isLockActive(lockRef)};
  }
  if(access.isLockActive(lockRef))throw accessError('The session to lock is still active');
  return {unlocked:false,lockConfirmed:true};
 });
}
