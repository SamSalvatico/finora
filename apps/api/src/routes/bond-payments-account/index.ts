import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import type { BondReceiptInput } from '../../../../../shared/bonds.ts';
import { saveBondReceipt } from '../../../../../server/bonds.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 const body={type:'object',additionalProperties:false,required:['status'],properties:{
  status:{type:'string'},note:{type:'string'},quantityOverride:{anyOf:[{type:'string'},{type:'null'}]},
  links:{type:'array',maxItems:1000,items:{type:'object',additionalProperties:false,required:['kind','id'],properties:{kind:{type:'string',enum:['income','redemption']},id:{type:'string'},combined:{type:'boolean'}}}}
 }};
 app.put('/api/bond-payments/:id/accounts/:accountId',{schema:{body,querystring:{type:'object',additionalProperties:false,properties:{today:{type:'string'}}}}},async request=>{
  const {id,accountId}=request.params as {id:string;accountId:string};
  return saveBondReceipt(db,id,accountId,request.body as BondReceiptInput,(request.query as {today?:string}).today);
 });
}
