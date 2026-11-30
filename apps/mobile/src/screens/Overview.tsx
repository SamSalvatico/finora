import { useState } from 'react';
import { View } from 'react-native';
import { Text, Button, Divider, useTheme } from 'react-native-paper';
import type { Database } from '@financial-life/data/database';
import { holdingsAt } from '@financial-life/data/portable/reports';
import { Decimal } from '@financial-life/domain/finance';
import { allocationGroups } from '@financial-life/domain/allocation';
import { today } from '../storage';
import { Page, Section, Row, Notice, Field, money, styles } from '../components';

export function Overview({db}:{db:Database}) {
  const [date,setDate]=useState(today()),[dateOpen,setDateOpen]=useState(false);
  const [expanded,setExpanded]=useState<string[]>([]);
  const theme=useTheme();
  let report:ReturnType<typeof holdingsAt>;
  try {report=holdingsAt(db,date,{includeCash:true});}
  catch {return <Page><Field label="Valuation date (YYYY-MM-DD)" value={date} onChange={setDate}/><Notice error>Enter a valid valuation date.</Notice></Page>;}
  const allocation=allocationGroups(report,'exposure');
  const toggle=(key:string)=>setExpanded(previous=>previous.includes(key)?previous.filter(id=>id!==key):[...previous,key]);
  return <Page>
    <View style={{alignItems:'flex-end'}}>
      <Button mode="outlined" icon="calendar-outline" textColor={theme.colors.onSurface} onPress={()=>setDateOpen(!dateOpen)} accessibilityLabel={`Valuation date ${date}. Change date`} accessibilityState={{expanded:dateOpen}} style={{backgroundColor:theme.colors.surface,borderRadius:10}} contentStyle={{minHeight:48}}>{date}</Button>
    </View>
    {dateOpen&&<Field label="Valuation date (YYYY-MM-DD)" value={date} onChange={setDate}/>}
    <View style={{backgroundColor:theme.colors.primaryContainer,padding:22,borderRadius:16,gap:12}}>
      <Text variant="titleMedium" style={{color:theme.colors.onPrimaryContainer}}>Tracked financial assets</Text>
      <Text selectable variant="headlineLarge" style={[styles.amount,{color:theme.colors.onPrimaryContainer,fontWeight:'700'}]}>{money(report.total)}</Text>
      <Divider style={{backgroundColor:'#B8A132'}}/>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:24}}>
        <View style={{gap:6}}><Text style={{color:theme.colors.onPrimaryContainer}}>Investments</Text><Text selectable variant="titleMedium" style={[styles.amount,{color:theme.colors.onPrimaryContainer}]}>{money(report.investmentValue)}</Text></View>
        <View style={{gap:6}}><Text style={{color:theme.colors.onPrimaryContainer}}>Cash</Text><Text selectable variant="titleMedium" style={[styles.amount,{color:theme.colors.onPrimaryContainer}]}>{money(report.cashValue)}</Text></View>
      </View>
    </View>
    {!report.complete&&<View style={{padding:16,borderRadius:10,backgroundColor:theme.colors.errorContainer}}><Text accessibilityRole="alert" style={{color:theme.colors.onErrorContainer}}>Incomplete valuation. Known subtotal: {money(report.knownSubtotal)}. {report.missing.join('. ')}</Text></View>}
    <Notice>Saved observations on or before {date}. Prices are not live.</Notice>
    <Section title="Holdings">
      {report.holdings.length===0&&<Notice>No holdings on this date. Add a purchase in Records.</Notice>}
      {report.holdings.map(h=>{
        const key=h.accountId+'/'+h.instrumentId,open=expanded.includes(key);
        return <View key={key} style={{padding:16,gap:8,borderRadius:16,backgroundColor:theme.colors.surface}}>
          <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:8}}><Text variant="titleMedium" style={{flexShrink:1}}>{h.instrumentName}</Text><Text selectable variant="titleMedium" style={styles.amount}>{money(h.value)}</Text></View>
          <Text style={{color:theme.colors.onSurfaceVariant}}>{h.accountName}</Text>
          <Text selectable variant="bodySmall" style={{color:theme.colors.onSurfaceVariant}}>Quantity: {h.quantity}{h.quotation==='percentage'?' nominal':''} · Price date: {h.priceDate??'Missing'}</Text>
          <Button textColor={theme.colors.onSurface} onPress={()=>toggle(key)} accessibilityState={{expanded:open}} contentStyle={{minHeight:48}}>{open?'Hide holding details':'Holding details'}</Button>
          {open&&<>
            <Text selectable>Remaining cost: {money(h.remainingCost)}</Text>
            <Text selectable>Average cost per {h.quotation==='percentage'?'nominal unit':'unit'}: {money(h.averageCost)}</Text>
            <Text selectable>Unrealized profit/loss: {money(h.unrealizedProfitLoss)}</Text>
            <Text selectable>Saved price: {h.quote??'Unknown'}{h.quote===null?'':h.quotation==='percentage'?'% of nominal':' EUR per unit'} · {h.priceDate??'No price date'}</Text>
          </>}
        </View>;
      })}
    </Section>
    <Section title="Cash by account">
      {report.cash.length===0&&<Notice>No accounts with cash tracking. Add an account in Records.</Notice>}
      {report.cash.map(c=><Row key={c.accountId} title={c.accountName} detail={`${money(c.value)} · Snapshot ${c.sourceDate??'missing'}`}>
        {c.calculated&&<Notice>Calculated from the snapshot and selected transaction cash adjustments.</Notice>}
      </Row>)}
    </Section>
    <Text selectable>Unrealized profit/loss: {money(report.unrealizedProfitLoss)}</Text>
    <Section title="Allocation">
      {!report.complete&&<Notice>Allocation percentages are unavailable until every value is known.</Notice>}
      {allocation.map(group=><Row key={group.id} title={group.label} detail={`${money(group.value)} · ${group.percentage===null?'Percentage unavailable':new Decimal(group.percentage).toFixed(1)+'%'}`}>
        {group.value===null&&<Notice>Known subtotal: {money(group.knownSubtotal)}</Notice>}
      </Row>)}
    </Section>
  </Page>;
}
