import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import type { IncomeInput } from '../../../../../shared/income.ts';
import { listIncome, saveIncome, incomeSchema } from '../../../../../server/income.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.get('/api/income',async()=>listIncome(db));
 app.post('/api/income',{schema:{body:incomeSchema()}},async(request,reply)=>reply.code(201).send(saveIncome(db,request.body as IncomeInput)));
}
