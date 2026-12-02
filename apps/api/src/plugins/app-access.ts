import cookie from '@fastify/cookie';
import type {FastifyInstance} from 'fastify';
import type {AppAccess} from '../access.ts';
import {accessError} from '../access.ts';
export const sessionCookie='app_session';
export default async function appAccess(app:FastifyInstance,{access,allowedHosts,developmentOrigins}:{access:AppAccess;allowedHosts:string[];developmentOrigins:string[]}) {
 await app.register(cookie);
 const publicRoutes=new Set(['GET /api/health','GET /api/access/status','POST /api/access/setup','POST /api/access/unlock']);
 app.addHook('onRequest',async(request,reply)=>{
   if(!request.url.startsWith('/api/') && request.routeOptions.url==='/*' && ['GET','HEAD'].includes(request.method))return;
   reply.header('Cache-Control','no-store');
   const host=request.headers.host||'',origin=request.headers.origin;
   const path=request.url.split('?')[0];
   const publicMutation=request.method==='POST' && ['/api/access/setup','/api/access/unlock'].includes(path);
   if(!allowedHosts.includes(host) || request.headers['sec-fetch-site']==='cross-site' ||
      (origin && origin!==`${request.protocol}://${host}` && !developmentOrigins.includes(origin)) || (publicMutation && !origin))
     throw accessError('Use the local application origin',403,'local_only');
   if(publicRoutes.has(`${request.method} ${path}`))return;
   const session=access.require(request.cookies[sessionCookie]);
   if(!['GET','HEAD','OPTIONS'].includes(request.method) && request.headers['x-app-csrf']!==session.csrf)
     throw accessError('App request verification failed',403,'csrf_required');
 });
}
