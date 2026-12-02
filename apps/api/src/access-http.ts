import type {FastifyReply,FastifyRequest} from 'fastify';
import type {AppAccess} from './access.ts';
export const sessionCookie='app_session';
export function bodySchema(properties:Record<string,unknown>) {
 return {body:{type:'object',additionalProperties:false,required:Object.keys(properties),properties}};
}
export const pinSchema={type:'string',minLength:6,maxLength:6,pattern:'^[0-9]{6}$'};
export function setSession(reply:FastifyReply,request:FastifyRequest,access:AppAccess,token:string) {
 reply.setCookie(sessionCookie,token,{path:'/api',httpOnly:true,sameSite:'strict',secure:request.protocol==='https'});
 return access.status(token);
}

export function verifyAction(access:AppAccess,request:FastifyRequest) {
 const pin=request.headers['x-app-pin'];
 return access.verifySensitive(request.cookies[sessionCookie]!,typeof pin==='string'?pin:undefined);
}

export function listenerHosts(address:string):string[] {
 const local=new URL(address),alias=new URL(address);alias.hostname='localhost';
 return [local.host,alias.host];
}
