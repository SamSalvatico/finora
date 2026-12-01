import {replicaStatus} from '@financial-life/sync/local';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, SegmentedButtons, Text, Searchbar, useTheme } from 'react-native-paper';
import type { Database } from '@financial-life/data/database';
import { listRecords } from '@financial-life/data/portable/records';
import type { Collection, RecordMap } from '@financial-life/data/portable/records';
import { Page, Row, Action, styles, Notice } from '../components';
export type Editable = Exclude<Collection,'prices'>;
export type EditRequest={kind:Editable;row?:RecordMap[Editable];prefill?:{accountId:string;date:string}};
const labels={accounts:'Accounts',instruments:'Instruments',cash:'Cash',transactions:'Transactions'};
export function Records({db,onEdit}:{db:Database;onEdit:(request:EditRequest)=>void}) {
  const theme=useTheme(),readOnly=replicaStatus(db).blocked;
  const [kind,setKind]=useState<Editable>('accounts'),[search,setSearch]=useState(''),[limit,setLimit]=useState(30);
  const accounts=listRecords(db,'accounts'),instruments=listRecords(db,'instruments');
  const name=(id:string)=>accounts.find(a=>a.id===id)?.name??instruments.find(i=>i.id===id)?.name??id;
  const rows=listRecords(db,kind).slice().reverse().map(row=>{
    if('institution' in row)return {row,title:row.name,detail:`${row.institution} · ${row.kind}${row.holdsCash?' · Cash enabled':''}`};
    if('assetType' in row)return {row,title:row.name,detail:`${row.assetType} · ${row.quotation}${row.isin?' · '+row.isin:''}`};
    if('balance' in row)return {row,title:name(row.accountId),detail:`${row.date} · ${row.balance} EUR`};
    return {row,title:name(row.instrumentId),detail:`${row.date} · ${row.action} ${row.quantity} · ${name(row.accountId)}`};
  }).filter(item=>JSON.stringify(item).toLowerCase().includes(search.toLowerCase()));
  return <Page>
    <View style={styles.row}>{(['accounts','instruments','cash','transactions'] as Editable[]).map(key=><Button key={key} mode={kind===key?'contained-tonal':'text'} onPress={()=>{setKind(key);setLimit(30);setSearch('');}} contentStyle={{minHeight:48}}>{labels[key]}</Button>)}</View>
    <Searchbar style={{backgroundColor:theme.colors.surfaceVariant}} placeholder={`Search ${labels[kind].toLowerCase()}`} accessibilityLabel="Search records" value={search} onChangeText={setSearch}/>
    <Button mode="contained" icon="plus" disabled={readOnly} onPress={()=>onEdit({kind})} contentStyle={{minHeight:48}}>Add {kind==='cash'?'cash snapshot':kind==='transactions'?'transaction':kind==='accounts'?'account':'instrument'}</Button>
    <Text variant="titleLarge" accessibilityRole="header">{labels[kind]} · {rows.length}</Text>
    {rows.length===0&&<Notice>{search?'No records match this search.':'No records yet. Add a record or import a desktop JSON backup in Transfer.'}</Notice>}
    {rows.slice(0,limit).map(({row,title,detail})=><Row key={'id' in row?row.id:row.accountId+row.date} title={title} detail={detail}>
      <Action onPress={()=>onEdit({kind,row})}>View and edit</Action>
    </Row>)}
    {rows.length>limit&&<Action onPress={()=>setLimit(limit+30)}>Show more records</Action>}
  </Page>;
}
