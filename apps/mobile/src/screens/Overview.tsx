import { useState } from 'react';
import { Text, Divider } from 'react-native-paper';
import type { Database } from '@financial-life/data/database';
import { holdingsAt } from '@financial-life/data/portable/reports';
import { Decimal } from '@financial-life/domain/finance';
import { exposureLabels } from '@financial-life/domain/contracts';
import { today } from '../storage';
import { Page, Section, Row, Notice, Field, money, styles } from '../components';
export function Overview({db}:{db:Database}) {
  const [date,setDate]=useState(today());
  let report:ReturnType<typeof holdingsAt>;
  try {report=holdingsAt(db,date,{includeCash:true});}
  catch {return <Page><Field label="Valuation date (YYYY-MM-DD)" value={date} onChange={setDate}/><Notice error>Enter a valid valuation date.</Notice></Page>;}
  const allocation=new Map<string,InstanceType<typeof Decimal>>();
  for(const h of report.holdings)if(h.value!==null){const label=exposureLabels[h.exposure];allocation.set(label,(allocation.get(label)??new Decimal(0)).plus(h.value));}
  if(report.cashValue!==null)allocation.set('Cash',new Decimal(report.cashValue));
  return <Page>
    <Field label="Valuation date (YYYY-MM-DD)" value={date} onChange={setDate}/>
    <Text variant="headlineSmall" accessibilityRole="header">Tracked financial assets</Text>
    <Text variant="headlineLarge" style={styles.amount}>{money(report.total)}</Text>
    {!report.complete&&<Notice>Incomplete valuation. Known subtotal: {money(report.knownSubtotal)}. {report.missing.join('. ')}</Notice>}
    <Text>Investment value: {money(report.investmentValue)}</Text>
    <Text>Cash value: {money(report.cashValue)}</Text>
    <Text>Unrealized profit/loss: {money(report.unrealizedProfitLoss)}</Text>
    <Notice>Values use saved observations on or before {date}. They are not live prices.</Notice>
    <Divider/>
    <Section title="Cash by account">
      {report.cash.length===0&&<Notice>No accounts with cash tracking. Add an account in Records.</Notice>}
      {report.cash.map(c=><Row key={c.accountId} title={c.accountName} detail={`${money(c.value)} · Snapshot ${c.sourceDate??'missing'}`}>
        {c.calculated&&<Notice>Calculated from the snapshot and selected transaction cash adjustments.</Notice>}
      </Row>)}
    </Section>
    <Section title="Holdings">
      {report.holdings.length===0&&<Notice>No holdings on this date. Add a purchase in Records.</Notice>}
      {report.holdings.map(h=><Row key={h.accountId+h.instrumentId} title={h.instrumentName} detail={h.accountName}>
        <Text selectable>Quantity: {h.quantity}{h.quotation==='percentage'?' nominal':''}</Text>
        <Text>Value: {money(h.value)} · Remaining cost: {money(h.remainingCost)}</Text>
        <Text selectable>Average cost: {h.averageCost??'Unknown'} · {h.quotation==='percentage'?'Price as % of nominal':'Price per unit'}</Text>
        <Text>Unrealized profit/loss: {money(h.unrealizedProfitLoss)}</Text>
        <Text selectable>Saved price: {h.quote??'Unknown'} · {h.priceDate??'No price date'}</Text>
      </Row>)}
    </Section>
    <Section title="Allocation">
      {!report.complete&&<Notice>Allocation percentages are unavailable until every value is known.</Notice>}
      {[...allocation].map(([label,value])=><Row key={label} title={label} detail={`${money(value.toString())} · ${report.complete&&report.total&&new Decimal(report.total).gt(0)?value.div(report.total).mul(100).toFixed(1)+'%':'Percentage unavailable'}`}/>)}
    </Section>
  </Page>;
}
