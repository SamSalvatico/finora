import { useEffect, useMemo, useState } from 'react';
import { BackHandler, Image, View } from 'react-native';
import { Text, Button, Divider, IconButton, useTheme } from 'react-native-paper';
import type { Database } from '@financial-life/data/database';
import { holdingsAt, historyRange, wealthSeries } from '@financial-life/data/portable/reports';
import { allocationGroups } from '@financial-life/domain/allocation';
import { today } from '../storage';
import { Page, Section, Notice, Field, money, styles, ErrorMessage } from '../components';
import { historyStart, type HistoryPeriod } from '../overview-data';
import { AllocationChart, HistoryChart } from '../OverviewCharts';
import { PortfolioDetails, type PortfolioActions } from './PortfolioDetails';
import { signal } from '../theme';

const summaryMoney = (value: string | null) => money(value).replace(' EUR', '\u00a0EUR');

export function Overview({ db, revision, active, syncBlocked, onOpenSync, onOpenRecords, ...actions }: PortfolioActions & {
  db: Database; revision: number; active: boolean; syncBlocked: boolean; onOpenSync: () => void; onOpenRecords: () => void;
}) {
  const [date, setDate] = useState(today()), [dateOpen, setDateOpen] = useState(false);
  const [period, setPeriod] = useState<HistoryPeriod>('3M');
  const [details, setDetails] = useState<{ exposure?: string } | null>(null);
  const theme = useTheme();
  useEffect(() => {
    if (!active || !details) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { setDetails(null); return true; });
    return () => subscription.remove();
  }, [active, details]);
  const data = useMemo(() => {
    try {
      const filter = { includeCash: true };
      const report = holdingsAt(db, date, filter);
      const from = historyStart(date, period, historyRange(db, filter).from);
      return { report, groups: allocationGroups(report, 'exposure'), points: from ? wealthSeries(db, from, date, filter) : [] };
    } catch (error) { return { error: ErrorMessage(error) }; }
  }, [db, date, period, revision]);
  // Keep the date field mounted while the user types an incomplete date.
  const dateControls = <View style={{ gap: 12 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
      <Button mode="outlined" icon="calendar-outline" onPress={() => setDateOpen(!dateOpen)} accessibilityLabel={`Valuation date ${date}. Change date`} accessibilityState={{ expanded: dateOpen }} contentStyle={{ minHeight: 48 }}>{date}</Button>
      <IconButton
        icon={syncBlocked ? 'sync-alert' : 'sync'}
        iconColor={syncBlocked ? theme.colors.error : theme.colors.onSurfaceVariant}
        accessibilityLabel={syncBlocked ? 'Google Drive sync needs attention' : 'Open Google Drive sync'}
        onPress={onOpenSync}
        style={{ width: 48, height: 48, margin: 0 }}
      />
    </View>
    {dateOpen && <Field label="Valuation date (YYYY-MM-DD)" value={date} onChange={setDate} date="required" />}
  </View>;
  if (!data.report) return <Page>{dateControls}<Notice error>{data.error}</Notice></Page>;
  const { report, groups, points } = data;
  if (details) return <PortfolioDetails key={details.exposure ?? 'all'} report={report} exposure={details.exposure} onClearFilter={() => setDetails({})} onBack={() => setDetails(null)} {...actions} />;
  const empty = groups.length === 0;
  return <Page>
    {dateControls}
    <View style={{ backgroundColor: signal.graphite, padding: 20, borderRadius: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text variant="titleMedium" accessibilityRole="header" style={{ flex: 1, color: '#FFFFFF' }}>Tracked financial assets</Text>
        <Image source={require('../../assets/brand/vault-in-time-symbol-white.png')} accessible={false} resizeMode="contain" style={{ width: 32, height: 32 }} />
      </View>
      <View style={{ gap: 4 }}>
        <Text selectable variant="headlineLarge" style={[styles.amount, { color: '#FFFFFF', fontWeight: '700' }]}>{summaryMoney(report.complete ? report.total : report.knownSubtotal)}</Text>
        {!report.complete && <Text style={{ color: signal.navigationText }}>Known subtotal · Total unknown</Text>}
      </View>
      <Divider style={{ backgroundColor: '#FFFFFF26' }} />
      <View style={{ gap: 8 }}>
        {([['Investments', report.investmentValue], ['Cash', report.cashValue]] as const).map(([label, value]) => (
          <View key={label} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
            <Text variant="bodyMedium" style={{ color: signal.navigationText }}>{label}</Text>
            <Text selectable variant="titleSmall" style={[styles.amount, { color: '#FFFFFF' }]}>{summaryMoney(value)}</Text>
          </View>
        ))}
      </View>
    </View>
    {!report.complete && <View style={{ padding: 12, borderRadius: 10, gap: 4, backgroundColor: theme.colors.errorContainer }}>
      <Text accessibilityRole="alert" style={{ color: theme.colors.onErrorContainer }}>Valuation incomplete · {report.missing.length} missing {report.missing.length === 1 ? 'value' : 'values'}</Text>
      <Button textColor={theme.colors.onErrorContainer} onPress={() => setDetails({})} contentStyle={{ minHeight: 48 }}>Review missing data</Button>
    </View>}
    <Notice>Saved observations on or before {date}. Prices are not live.</Notice>
    {empty ? <>
      <Text variant="titleLarge">No assets tracked on this date</Text>
      <Notice>Add a purchase or cash snapshot in Records, or import a backup in Transfer.</Notice>
      <Button mode="outlined" onPress={onOpenRecords} contentStyle={{ minHeight: 48 }}>Open Records</Button>
    </> : <Section title="Allocation by exposure">
      <AllocationChart groups={groups} complete={report.complete} onSelect={exposure => setDetails({ exposure })} />
    </Section>}
    <Section title="Assets over time">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(['1M', '3M', '6M', '1Y', 'All'] as const).map(value => <Button key={value} compact mode={period === value ? 'contained-tonal' : 'outlined'} onPress={() => setPeriod(value)} accessibilityLabel={`Show ${value === 'All' ? 'all recorded history' : value + ' history'}`} accessibilityState={{ selected: period === value }} contentStyle={{ minHeight: 48 }} style={{ minWidth: 48 }}>{value}</Button>)}
      </View>
      <View style={{ padding: 16, borderRadius: 16, backgroundColor: theme.colors.surface }}>
        <HistoryChart key={period + date} points={points} />
      </View>
    </Section>
    <View style={{ gap: 4, marginTop: 12 }}>
      <Text variant="titleMedium">Unrealized profit/loss</Text>
      <Text selectable variant="headlineSmall" style={styles.amount}>{money(report.unrealizedProfitLoss)}</Text>
      <Notice>Remaining holdings · Excludes income, sale fees, and taxes.</Notice>
    </View>
    <Button mode="outlined" icon="format-list-bulleted" onPress={() => setDetails({})} contentStyle={{ minHeight: 48 }}>Portfolio details</Button>
  </Page>;
}
