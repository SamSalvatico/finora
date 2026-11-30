import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../routes.ts';
import type { IncomeInput } from '@financial-life/domain/income';
import { listIncome, saveIncome, incomeSchema } from '@financial-life/data/node/income';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.get('/api/income',async()=>listIncome(db));
 app.post('/api/income',{schema:{body:incomeSchema()}},async(request,reply)=>reply.code(201).send(saveIncome(db,request.body as IncomeInput)));
}
