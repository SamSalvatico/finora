import type {FastifyInstance} from 'fastify';
import type {RouteOptions} from '../../routes.ts';
import {matchingToken} from '../../access-http.ts';
export default async function(app:FastifyInstance,{access}:RouteOptions) {
 app.get('/api/access/status',async r=>{const status=access.status(matchingToken(access,r));return {configured:access.configured(),recoveryRequired:access.recoveryRequired(),retryAt:access.retryAt(),...status};});
}
