import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { DomainError } from '@financial-life/domain/contracts';
import { parseDate } from '@financial-life/domain/input';
import type { Income, IncomeInput } from '@financial-life/domain/income';
import { Decimal } from '@financial-life/domain/finance';
export function listIncome(db: Database.Database): Income[] {
 return db.prepare('SELECT id,date,account_id AS accountId,instrument_id AS instrumentId,payment_type AS paymentType,amount,note FROM income ORDER BY date,id').all() as Income[];
}
export function normalizeIncome(db: Database.Database, raw: IncomeInput): IncomeInput {
 const fail=(field:string,message:string):never=>{throw new DomainError(message,422,[{field,message}]);};
 if(typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) fail('date','Use an ISO payment date');
 try { parseDate(raw.date,true); } catch { fail('date','Use a real payment date'); }
 if(!db.prepare('SELECT id FROM accounts WHERE id=?').get(raw.accountId))fail('accountId','Choose an existing account');
 if(!db.prepare('SELECT id FROM instruments WHERE id=?').get(raw.instrumentId))fail('instrumentId','Choose an existing instrument');
 if(!['dividend','coupon'].includes(raw.paymentType))fail('paymentType','Choose dividend or coupon');
 if(typeof raw.amount !== 'string' || raw.amount.length>1000 || !/^\d+(?:\.\d+)?$/.test(raw.amount)) fail('amount','Use a nonnegative net EUR amount');
 if(raw.note !== undefined && (typeof raw.note !== 'string' || raw.note.length>10000))fail('note','Use a note of at most 10000 characters');
 return {date:raw.date,accountId:raw.accountId,instrumentId:raw.instrumentId,paymentType:raw.paymentType,amount:new Decimal(raw.amount).toString(),note:raw.note ?? ''};
}
export function saveIncome(db: Database.Database, raw: IncomeInput, id = randomUUID()): Income {
 const row={...normalizeIncome(db,raw),id};
 db.prepare('INSERT INTO income(id,date,account_id,instrument_id,payment_type,amount,note) VALUES(?,?,?,?,?,?,?)').run(row.id,row.date,row.accountId,row.instrumentId,row.paymentType,row.amount,row.note);
 return row;
}
export function mutateIncome(db: Database.Database,id:string,patch?:Partial<IncomeInput>): Income | null {
 return db.transaction(()=>{
  const old=listIncome(db).find(x=>x.id===id);if(!old)throw new DomainError('Income record not found',404);
  if(!patch){db.prepare('DELETE FROM income WHERE id=?').run(id);return null;}
  const row={...normalizeIncome(db,{...old,...patch}),id};
  db.prepare('UPDATE income SET date=?,account_id=?,instrument_id=?,payment_type=?,amount=?,note=? WHERE id=?').run(row.date,row.accountId,row.instrumentId,row.paymentType,row.amount,row.note,id);
  return row;
 }).immediate();
}
export const incomeSchema = (patch=false)=>({type:'object',additionalProperties:false,minProperties:1,required:patch?[]:['date','accountId','instrumentId','paymentType','amount'],properties:{date:{type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}$'},accountId:{type:'string',minLength:1,maxLength:1000},instrumentId:{type:'string',minLength:1,maxLength:1000},paymentType:{type:'string',enum:['dividend','coupon']},amount:{type:'string',pattern:'^\\d+(?:\\.\\d+)?$',maxLength:1000},note:{type:'string',maxLength:10000}}});
