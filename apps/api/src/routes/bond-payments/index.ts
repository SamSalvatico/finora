import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../routes.ts';
import type { BondPaymentInput } from '@financial-life/domain/bonds';
import { listBondPayments, saveBondPayment } from '@financial-life/data/node/bonds';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.get('/api/bond-payments',async()=>listBondPayments(db));
 app.post('/api/bond-payments', {schema:{body:{type:'object',additionalProperties:false,required:['instrumentId','date','paymentType','amount'],properties:{instrumentId:{type:'string'},date:{type:'string'},paymentType:{type:'string'},amount:{anyOf:[{type:'string'},{type:'null'}]},referenceDate:{anyOf:[{type:'string'},{type:'null'}]},note:{type:'string'}}}}},async(request,reply)=>reply.code(201).send(saveBondPayment(db,request.body as BondPaymentInput)));
}
