import type {FastifyInstance} from 'fastify';
import type {RouteOptions} from '../../routes.ts';
import {bodySchema,pinSchema,sessionCookie,setSession} from '../../access-http.ts';
export default async function(app:FastifyInstance,{access}:RouteOptions) {
 app.post('/api/access/presence',{schema:bodySchema({tabId:{type:'string',minLength:1,maxLength:128},visible:{type:'boolean'},activity:{type:'boolean'}})},async r=>access.presence(r.cookies[sessionCookie]!,r.body as import('../../access-sessions.ts').Presence));
}
