import type {FastifyInstance} from 'fastify';
import type {RouteOptions} from '../../routes.ts';
import {bodySchema,pinSchema,sessionCookie,setSession} from '../../access-http.ts';
export default async function(app:FastifyInstance,{access}:RouteOptions) {
 app.post('/api/access/pin',{bodyLimit:1024,schema:bodySchema({currentPin:pinSchema,nextPin:pinSchema,confirmation:pinSchema})},async(r,reply)=>{const b=r.body as {currentPin:string;nextPin:string;confirmation:string};await access.changePin(r.cookies[sessionCookie]!,b.currentPin,b.nextPin,b.confirmation);reply.clearCookie(sessionCookie,{path:'/api'});return {unlocked:false};});
}
