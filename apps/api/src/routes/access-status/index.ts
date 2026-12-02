import type {FastifyInstance} from 'fastify';
import type {RouteOptions} from '../../routes.ts';
import {bodySchema,pinSchema,sessionCookie,setSession} from '../../access-http.ts';
export default async function(app:FastifyInstance,{access}:RouteOptions) {
 app.get('/api/access/status',async r=>({configured:access.configured(),recoveryRequired:access.recoveryRequired(),retryAt:access.retryAt(),...access.status(r.cookies[sessionCookie])}));
}
