import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import type { IncomeInput } from '../../../../../shared/income.ts';
import { mutateIncome, incomeSchema } from '../../../../../server/income.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.patch('/api/income/:id',{schema:{body:incomeSchema(true)}},async request=>mutateIncome(db,(request.params as {id:string}).id,request.body as Partial<IncomeInput>));
 app.delete('/api/income/:id',async(request,reply)=>{mutateIncome(db,(request.params as {id:string}).id);return reply.code(204).send();});
}
