import type {FastifyInstance} from 'fastify';
import type {RouteOptions} from '../../routes.ts';
import {bodySchema,pinSchema,requestOrigin,setSession} from '../../access-http.ts';
export default async function(app:FastifyInstance,{access}:RouteOptions) {
 app.post('/api/access/unlock',{bodyLimit:1024,schema:bodySchema({pin:pinSchema})},async(r,reply)=>{const issuance=await access.unlock((r.body as {pin:string}).pin,requestOrigin(r));return setSession(reply,r,access,issuance);});
}
