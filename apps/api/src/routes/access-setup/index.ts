import type {FastifyInstance} from 'fastify';
import type {RouteOptions} from '../../routes.ts';
import {bodySchema,pinSchema,setSession} from '../../access-http.ts';
export default async function(app:FastifyInstance,{access}:RouteOptions) {
 app.post('/api/access/setup',{bodyLimit:1024,schema:bodySchema({capability:{type:'string',minLength:64,maxLength:64,pattern:'^[a-f0-9]{64}$'},purpose:{enum:['setup','recover']},pin:pinSchema,confirmation:pinSchema})},async(r,reply)=>{
   const b=r.body as {capability:string;purpose:'setup'|'recover';pin:string;confirmation:string};
   const {token}=await access.completeSetup(b.capability,b.purpose,b.pin,b.confirmation);return setSession(reply,r,access,token);
 });
}
