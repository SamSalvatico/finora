// Fictional, complete desktop dataset for native adapter verification. Never reads personal data.
import { writeFileSync } from 'node:fs';
import { openDatabase } from '@financial-life/data/node/db';
import { createBackup } from '@financial-life/data/node/backups';
import { createMetadata, saveManualTransaction, saveBatch } from '@financial-life/data/node/records';
import { saveIncome } from '@financial-life/data/node/income';
import { saveBondPayment, saveBondReceipt } from '@financial-life/data/node/bonds';
import { savePlanningConfiguration } from '@financial-life/data/node/planning';
import { monthlyReview, saveReviewEvidence, decideReviewCheck, completeReviewAccount, completeMonthlyReview } from '@financial-life/data/node/reviews';
import { previewImport, commitImport } from '@financial-life/data/node/imports';
import { fetchPrices, reviewPrices, commitPrices } from '../apps/api/src/services/eodhd.ts';
import { emptyReviewEvidence } from '@financial-life/domain/reviews';
import { holdingsAt } from '@financial-life/data/node/reports';
const db=openDatabase(':memory:'),config={staleDays:7,priceDateGapDays:7};
try{
  const a=createMetadata(db,'accounts',{name:'Example broker',institution:'Example bank',kind:'broker',holdsCash:true});
  const i=createMetadata(db,'instruments',{name:'Example government bond',assetType:'bond',exposure:'government-bonds',quotation:'percentage',eodhdTicker:'EXAMPLE',eodhdExchange:'MI',eodhdQuotationConfirmed:true});
  saveBatch(db,{kind:'cash',rows:[{accountId:a.id,date:'2026-10-01',balance:'2000.12'}]});
  saveManualTransaction(db,{accountId:a.id,instrumentId:i.id,date:'2026-10-02',action:'buy',quantity:'1000.1234',quote:'98',fee:'2',actualTotal:'990.1234',cashAdjustment:true,saveId:'example-manual'});
  saveManualTransaction(db,{accountId:a.id,instrumentId:i.id,date:'2026-10-04',action:'sell',quantity:'100',quote:'99',fee:'1',actualTotal:null,saveId:'example-sell'});
  const income=saveIncome(db,{accountId:a.id,instrumentId:i.id,date:'2026-10-20',paymentType:'coupon',amount:'12.34'});
  const coupon=saveBondPayment(db,{instrumentId:i.id,date:'2026-10-20',paymentType:'coupon',amount:'1.5'});
  saveBondPayment(db,{instrumentId:i.id,date:'2030-10-20',paymentType:'principal',amount:'100'});
  saveBondReceipt(db,coupon.id,a.id,{status:'received',links:[{kind:'income',id:income.id}]},'2026-11-29');
  savePlanningConfiguration(db,{accountIds:[a.id],targets:{'government-bonds':'100'}});
  const request={kind:'income',csv:`date,account,instrument,payment_type,amount\n2026-10-21,${a.id},${i.id},coupon,1.23`};
  const p=previewImport(db,request);commitImport(db,{...request,importId:'example-import',reviewToken:p.reviewToken});
  await fetchPrices(db,[i.id],'2026-10-30',7,async()=>({date:'2026-10-30',quote:'102.34'}));
  const prices=reviewPrices(db,'2026-10-30',[i.id]);commitPrices(db,'2026-10-30',[i.id],prices.token,'example-prices');
  const options={today:'2026-11-29',staleDays:7};monthlyReview(db,'2026-10',options);
  saveReviewEvidence(db,'2026-10',a.id,{...emptyReviewEvidence(),balanceDate:'2026-10-31',reference:'Example statement €',cash:'1009.9966',positions:[{label:'Known bond',instrumentId:i.id,quantity:'900.1234'},{label:'Historical removed instrument',instrumentId:null,quantity:'3'}]},options);
  const review=monthlyReview(db,'2026-10',options);
  for(const c of review.accounts[0].checks)decideReviewCheck(db,'2026-10',a.id,c.key,{decision:c.issues.length?'exception':'ok',reason:c.issues.length?'Inspected example exception':'',fingerprint:c.fingerprint},options);
  completeReviewAccount(db,'2026-10',a.id,options);completeMonthlyReview(db,'2026-10',options);
  const backup=createBackup(db,config),report=holdingsAt(db,'2026-10-31',{includeCash:true});
  for(const [table,rows]of Object.entries(backup.data))if(!rows.length)throw new Error('Fixture must cover '+table);
  writeFileSync(new URL('../apps/mobile/src/native-fixture.json',import.meta.url),JSON.stringify({backup,report},null,2)+'\n');
  console.log('Generated complete 20-table fictional desktop fixture.');
}finally{db.close();}
