import type {FastifyReply,FastifyRequest} from 'fastify';
import type {AppAccess} from './access.ts';
import {accessError} from './access.ts';
export const sessionCookie='app_session';
export const proofHeader='x-app-proof';
export const requestOrigin=(request:FastifyRequest)=>`${request.protocol}://${request.headers.host}`;
export function bodySchema(properties:Record<string,unknown>) {
 return {body:{type:'object',additionalProperties:false,required:Object.keys(properties),properties}};
}
export const pinSchema={type:'string',minLength:6,maxLength:6,pattern:'^[0-9]{6}$'};
export function setSession(reply:FastifyReply,request:FastifyRequest,access:AppAccess,{token,session}:ReturnType<AppAccess['issue']>) {
 reply.setCookie(sessionCookie,token,{path:'/api',httpOnly:true,sameSite:'strict',secure:request.protocol==='https'});
 return {...access.status(token),proof:session.proof};
}

export function matchingToken(access:AppAccess,request:FastifyRequest) {
 const token=request.cookies[sessionCookie];
 return access.matches(token,request.headers[proofHeader],requestOrigin(request))?token:undefined;
}

export function authorizeSession(access:AppAccess,request:FastifyRequest) {
 const session=access.require(matchingToken(access,request));
 if(!['GET','HEAD','OPTIONS'].includes(request.method) && request.headers['x-app-csrf']!==session.csrf)
  throw accessError('App request verification failed',403,'csrf_required');
 return session;
}

export function verifyAction(access:AppAccess,request:FastifyRequest) {
 const pin=request.headers['x-app-pin'];
 return access.verifySensitive(request.cookies[sessionCookie]!,typeof pin==='string'?pin:undefined);
}

export function listenerHosts(address:string):string[] {
 const local=new URL(address),alias=new URL(address);alias.hostname='localhost';
 return [local.host,alias.host];
}
