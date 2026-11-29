import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import type { BondPaymentInput } from '../../../../../shared/bonds.ts';
import { listBondPayments,saveBondPayment,deleteBondPayment } from '../../../../../server/bonds.ts';
import { DomainError } from '../../../../../shared/contracts.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.patch('/api/bond-payments/:id',{schema:{body:{type:'object',minProperties:1,additionalProperties:false,properties:{date:{type:'string'},paymentType:{type:'string'},amount:{anyOf:[{type:'string'},{type:'null'}]},referenceDate:{anyOf:[{type:'string'},{type:'null'}]},note:{type:'string'},instrumentId:{type:'string'}}}}},async request=>{const id=(request.params as {id:string}).id,old=listBondPayments(db).find(p=>p.id===id);if(!old)throw new DomainError('Scheduled payment not found',404);return saveBondPayment(db,{...old,...request.body as Partial<BondPaymentInput>},id);});
 app.delete('/api/bond-payments/:id',async(request,reply)=>{deleteBondPayment(db,(request.params as {id:string}).id);return reply.code(204).send();});
}
