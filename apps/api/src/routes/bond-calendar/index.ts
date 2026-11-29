import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import type { BondCalendarFilter } from '../../../../../shared/bonds.ts';
import { bondCalendar } from '../../../../../server/bonds.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.get('/api/bond-calendar',{schema:{querystring:{type:'object',additionalProperties:false,properties:Object.fromEntries(['today','from','to','accountId','instrumentId','paymentType','status','search'].map(k=>[k,{type:'string',maxLength:1000}]))}}},async request=>bondCalendar(db,request.query as BondCalendarFilter));
}
