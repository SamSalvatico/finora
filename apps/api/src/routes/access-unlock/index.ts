import type {FastifyInstance} from 'fastify';
import type {RouteOptions} from '../../routes.ts';
import {bodySchema,pinSchema,sessionCookie,setSession} from '../../access-http.ts';
export default async function(app:FastifyInstance,{access}:RouteOptions) {
 app.post('/api/access/unlock',{bodyLimit:1024,schema:bodySchema({pin:pinSchema})},async(r,reply)=>{const {token}=await access.unlock((r.body as {pin:string}).pin);return setSession(reply,r,access,token);});
}
