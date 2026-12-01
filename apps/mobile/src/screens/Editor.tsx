import { useEffect, useRef, useState } from 'react';
import {replicaStatus} from '@financial-life/sync/local';
import {assertFinancialWrite} from '@financial-life/sync/access';
import { BackHandler, View, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Appbar, Button, Checkbox, Text, SegmentedButtons, useTheme } from 'react-native-paper';
import * as Crypto from 'expo-crypto';
import type { Database } from '@financial-life/data/database';
import { createMetadata, listRecords, mutateRecord, saveBatch, saveManualTransaction } from '@financial-life/data/portable/records';
import { datasetGeneration } from '@financial-life/data/portable/backups';
import type { TransactionInput, AssetType, Transaction } from '@financial-life/domain/contracts';
import { assetTypes, exposuresByAssetType, exposureLabels } from '@financial-life/domain/contracts';
import { Field, Choice, SearchChoice, Notice, confirm, ErrorMessage, styles } from '../components';
import { today } from '../storage';
import type { EditRequest } from './Records';
import { updateForm } from '../forms';
import type { Form } from '../forms';
function initialForm({kind,row,prefill}:EditRequest):Form {
  const defaults:Form=kind==='accounts'?{name:'',institution:'',kind:'broker',holdsCash:true,trackingStart:'',trackingEnd:''}:kind==='instruments'?{name:'',isin:'',assetType:'etf',exposure:'unspecified',quotation:'per-unit',market:'',defaultBrokerId:'',eodhdTicker:'',eodhdExchange:'',eodhdQuotationConfirmed:false}:kind==='cash'?{accountId:'',date:today(),balance:''}:{accountId:'',instrumentId:'',date:today(),action:'buy',quantity:'',quote:'',fee:'0',actualTotal:'',note:'',transactionRef:'',cashAdjustment:false};
  return {...defaults,...prefill,...Object.fromEntries(Object.entries(row??{}).map(([key,value])=>[key,value??'']))} as Form;
}
export function Editor({db,request,onClose,onSaved}:{db:Database;request:EditRequest;onClose:()=>void;onSaved:()=>void}) {
  const [initial]=useState(()=>initialForm(request)),[form,setForm]=useState(initial),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [saveId]=useState(Crypto.randomUUID),[generation]=useState(()=>datasetGeneration(db));const submitting=useRef(false);
  const theme=useTheme(),readOnly=replicaStatus(db).blocked;
  const [optionalOpen,setOptionalOpen]=useState(false);
  const {kind,row}=request;const accounts=listRecords(db,'accounts'),instruments=listRecords(db,'instruments');
  const title=kind==='cash'?'cash snapshot':kind==='transactions'?'transaction':kind==='accounts'?'account':'instrument';
  const dirty=JSON.stringify(initial)!==JSON.stringify(form);
  function close(){if(dirty)confirm('Discard changes?','Your unsaved changes will be lost.',onClose);else onClose();}
  useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',()=>{close();return true;});return()=>sub.remove();},[dirty]);
  const set=(key:string,value:string|boolean)=>setForm(f=>updateForm(f,key,value));
  const field=(key:string,label:string,decimal=false)=><Field key={key} label={label} value={String(form[key]??'')} decimal={decimal} date={key==='date'?'required':key==='trackingStart'||key==='trackingEnd'?'optional':undefined} onChange={value=>set(key,value)}/>;
  const choice=(key:string,label:string,options:{value:string;label:string}[])=>(key==='accountId'||key==='instrumentId')?<SearchChoice label={label} value={String(form[key])} options={options} onChange={value=>set(key,value)}/>:<Choice label={label} value={String(form[key])} options={options} onChange={value=>set(key,value)}/>;
  const check=(key:string,label:string)=><Checkbox.Item label={label} status={form[key]?'checked':'unchecked'} onPress={()=>set(key,!form[key])} style={{minHeight:48}}/>;
  function apply(remove=false){
    if(submitting.current)return;submitting.current=true;setBusy(true);setError('');
    try {
      assertFinancialWrite(db);
      if(generation!==datasetGeneration(db))throw new Error('The dataset was replaced. Close this form and open the current record.');
      const input={...form} as Record<string,unknown>;
      const nullable=kind==='accounts'?['trackingStart','trackingEnd']:kind==='instruments'?['isin','market','defaultBrokerId','eodhdTicker','eodhdExchange']:kind==='transactions'?['actualTotal','transactionRef']:[];
      for(const key of nullable)if(input[key]==='')input[key]=null;
      if(row){const key='id' in row?[row.id]:[row.accountId,row.date];mutateRecord(db,kind,key,remove?undefined:input);}
      else if(kind==='accounts'||kind==='instruments')createMetadata(db,kind,input);
      else if(kind==='cash')saveBatch(db,{kind:'cash',rows:[input as any]});
      else saveManualTransaction(db,{...input as TransactionInput,saveId});
      onSaved();
    }catch(e){setError(ErrorMessage(e));}finally{submitting.current=false;setBusy(false);}
  }
  return <KeyboardAvoidingView style={[styles.grow,{backgroundColor:theme.colors.background}]} behavior={Platform.OS==='ios'?'padding':'height'}><Appbar.Header elevated={false} style={{backgroundColor:theme.colors.background}}><Appbar.BackAction onPress={close}/><Appbar.Content title={`${row?'Edit':'Add'} ${title}`}/></Appbar.Header><ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.page}>
    {kind==='transactions'&&<SegmentedButtons value={String(form.action)} onValueChange={value=>set('action',value)} buttons={[{value:'buy',label:'Buy',style:{minHeight:48}},{value:'sell',label:'Sell',style:{minHeight:48}},...(form.action==='redemption'?[{value:'redemption',label:'Redemption'}]:[])]} style={{marginBottom:4}}/>}
    {row&&kind!=='transactions'&&<Text selectable variant="bodySmall">Record ID: {'id' in row?row.id:row.accountId+' / '+row.date}</Text>}
    {(kind==='accounts'||kind==='instruments')&&field('name','Name')}
    {kind==='accounts'&&<>
      {field('institution','Institution')}{choice('kind','Account kind',[{value:'bank',label:'Bank'},{value:'broker',label:'Broker'}])}
      {check('holdsCash','Track cash in this account')}{field('trackingStart','Tracking start (optional YYYY-MM-DD)')}{field('trackingEnd','Tracking end (optional YYYY-MM-DD)')}
    </>}
    {kind==='instruments'&&<>
      {field('isin','ISIN (optional)')}
      <Choice label="Asset type" value={String(form.assetType)} options={assetTypes.map(value=>({value,label:value.toUpperCase()}))} onChange={value=>setForm(f=>({...f,assetType:value,exposure:exposuresByAssetType[value as AssetType][0]}))}/>
      {choice('exposure','Exposure',exposuresByAssetType[form.assetType as AssetType].map(value=>({value,label:exposureLabels[value]})))}
      {choice('quotation','Quotation convention',[{value:'per-unit',label:'Money per unit'},{value:'percentage',label:'Percentage of nominal amount'}])}
      {field('market','Market (optional description)')}{choice('defaultBrokerId','Default broker (optional)',[{value:'',label:'None'},...accounts.filter(a=>a.kind==='broker').map(a=>({value:a.id,label:a.name}))])}
      {field('eodhdTicker','EODHD ticker (optional)')}{field('eodhdExchange','EODHD exchange (optional)')}
      {check('eodhdQuotationConfirmed','I verified that the listing uses this quotation convention')}
    </>}
    {kind==='cash'&&<>
      {choice('accountId','Account',accounts.map(a=>({value:a.id,label:a.name})))}
      {field('date','Financial date (YYYY-MM-DD)')}
    </>}
    {kind==='cash'&&<>{field('balance','End-of-day cash balance (EUR)',true)}<Notice>Cash snapshots are independent of investment transactions.</Notice></>}
    {kind==='transactions'&&<>
      {choice('instrumentId','Instrument',instruments.map(i=>({value:i.id,label:i.name})))}
      {field('quantity',instruments.find(i=>i.id===form.instrumentId)?.quotation==='percentage'?'Nominal amount':'Quantity',true)}
      {field('quote',instruments.find(i=>i.id===form.instrumentId)?.quotation==='percentage'?'Price (% of nominal amount)':'Unit price (EUR)',true)}
      {field('date','Transaction date (YYYY-MM-DD)')}
      {choice('accountId','Account',accounts.map(a=>({value:a.id,label:a.name})))}
      <Button mode="contained-tonal" textColor={theme.colors.onSurface} buttonColor={theme.colors.surfaceVariant} icon={optionalOpen?'chevron-up':'chevron-down'} onPress={()=>setOptionalOpen(!optionalOpen)} accessibilityState={{expanded:optionalOpen}} contentStyle={{minHeight:48}} labelStyle={{flexShrink:1}}>Optional fees and settlement details</Button>
      {optionalOpen&&<>
      {field('fee','Fee (EUR)',true)}{field('actualTotal','Actual settlement total (optional EUR)',true)}
      {field('transactionRef','Transaction reference (optional)')}{field('note','Note (optional)')}
      {check('cashAdjustment','Include a transaction-linked calculated cash adjustment')}
      <Notice>Cash snapshots do not change. A purchase saves its transaction quote as a price only if that date has no saved price.</Notice>
      {row&&<Text selectable variant="bodySmall">Record ID: {(row as Transaction).id}</Text>}
      {row&&<Notice>Within-day order: {(row as Transaction).withinDayOrder}. Use desktop to reorder same-day transactions.</Notice>}
      </>}
      <Notice>Recorded values stay available offline. Cash snapshots remain independent.</Notice>
    </>}
    {readOnly&&<Notice>Read only. Resolve conflicts in Sync before saving or deleting records.</Notice>}
    <Button mode="outlined" onPress={close} disabled={busy} contentStyle={{minHeight:48}}>Cancel</Button>
    {row&&<Button textColor={theme.colors.error} onPress={()=>confirm('Delete '+title+'?','This removes the record. Financial history and dependency checks must still pass.',()=>apply(true),true)} disabled={busy||readOnly} contentStyle={{minHeight:48}}>Delete {title}</Button>}
  </ScrollView><View style={{padding:16,gap:8,backgroundColor:theme.colors.surface}}>
    {error&&<Text accessibilityRole="alert" style={{color:theme.colors.error}}>{error}</Text>}
    <Button mode="contained" buttonColor={theme.colors.primaryContainer} textColor={theme.colors.onPrimaryContainer} onPress={()=>apply()} disabled={busy||readOnly} loading={busy} contentStyle={{minHeight:48}}>Save {title}</Button>
  </View></KeyboardAvoidingView>;
}
