import type {FastifyInstance} from 'fastify';
import type {RouteOptions} from '../../routes.ts';
import {bodySchema,pinSchema,sessionCookie,setSession} from '../../access-http.ts';
export default async function(app:FastifyInstance,{access}:RouteOptions) {
 app.post('/api/access/lock',{schema:bodySchema({})},async(r,reply)=>{access.revoke(r.cookies[sessionCookie]!);reply.clearCookie(sessionCookie,{path:'/api'});return {unlocked:false};});
}
