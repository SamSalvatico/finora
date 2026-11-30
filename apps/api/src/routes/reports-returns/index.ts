import type { FastifyInstance } from 'fastify';
import { reportQuery, type RouteOptions } from '../../routes.ts';
import { investmentReturns } from '@financial-life/data/node/returns';
export default async function(app:FastifyInstance,{db}:RouteOptions){app.get('/api/reports/returns',async request=>{const {params,filter}=reportQuery(request.url);return investmentReturns(db,params.get('from')??'',params.get('to')??'',filter);});}
