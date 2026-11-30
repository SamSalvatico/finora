import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../routes.ts';
import type { IncomeInput } from '@financial-life/domain/income';
import { mutateIncome, incomeSchema } from '@financial-life/data/node/income';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.patch('/api/income/:id',{schema:{body:incomeSchema(true)}},async request=>mutateIncome(db,(request.params as {id:string}).id,request.body as Partial<IncomeInput>));
 app.delete('/api/income/:id',async(request,reply)=>{mutateIncome(db,(request.params as {id:string}).id);return reply.code(204).send();});
}
