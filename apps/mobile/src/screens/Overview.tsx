import { useState } from 'react';
import { Text, Divider } from 'react-native-paper';
import type { Database } from '@financial-life/data/database';
import { holdingsAt } from '@financial-life/data/portable/reports';
import { Decimal } from '@financial-life/domain/finance';
import { allocationGroups } from '@financial-life/domain/allocation';
import { today } from '../storage';
import { Page, Section, Row, Notice, Field, money, styles } from '../components';
export function Overview({db}:{db:Database}) {
  const [date,setDate]=useState(today());
  let report:ReturnType<typeof holdingsAt>;
  try {report=holdingsAt(db,date,{includeCash:true});}
  catch {return <Page><Field label="Valuation date (YYYY-MM-DD)" value={date} onChange={setDate}/><Notice error>Enter a valid valuation date.</Notice></Page>;}
  const allocation=allocationGroups(report,'exposure');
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
        <Text>Average cost per {h.quotation==='percentage'?'nominal unit':'unit'}: {money(h.averageCost)}</Text>
        <Text>Unrealized profit/loss: {money(h.unrealizedProfitLoss)}</Text>
        <Text selectable>Saved price: {h.quote??'Unknown'}{h.quote===null?'':h.quotation==='percentage'?'% of nominal':' EUR per unit'} · {h.priceDate??'No price date'}</Text>
      </Row>)}
    </Section>
    <Section title="Allocation">
      {!report.complete&&<Notice>Allocation percentages are unavailable until every value is known.</Notice>}
      {allocation.map(group=><Row key={group.id} title={group.label} detail={`${money(group.value)} · ${group.percentage===null?'Percentage unavailable':new Decimal(group.percentage).toFixed(1)+'%'}`}>
        {group.value===null&&<Notice>Known subtotal: {money(group.knownSubtotal)}</Notice>}
      </Row>)}
    </Section>
  </Page>;
}
