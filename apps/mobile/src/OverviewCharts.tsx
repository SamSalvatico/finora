import { useMemo, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import { IconButton, Text, TouchableRipple, useTheme } from 'react-native-paper';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import type { WealthPoint } from '@financial-life/domain/contracts';
import type { AllocationGroup } from '@financial-life/domain/allocation';
import { Decimal } from '@financial-life/domain/finance';
import { historyFields, historyPlot, type HistoryField } from './overview-data';
import { money, Notice, styles } from './components';

const exposureColors: Record<string, [string, string]> = {
  equity: ['#0057B8', '#7DA8FF'],
  'government-bonds': ['#007A46', '#4FD18B'],
  'corporate-bonds': ['#7B2CBF', '#C69BFF'],
  'money-market': ['#007F9A', '#41C9E2'],
  mixed: ['#B01367', '#FF86C2'],
  other: ['#20232B', '#F1F2F4'],
  unspecified: ['#5E6673', '#A9B2C2'],
  cash: ['#C45100', '#FFAA45'],
};
export const exposureColor = (id: string, dark: boolean) => (exposureColors[id] ?? exposureColors.unspecified)[dark ? 1 : 0];

export function AllocationChart({ groups, complete, onSelect }: {
  groups: AllocationGroup[]; complete: boolean; onSelect: (exposure: string) => void;
}) {
  const theme = useTheme();
  const drawable = groups.length > 0 && groups.every(group => group.percentage !== null);
  let angle = -Math.PI / 2;
  return <View style={{ gap: 12 }}>
    {drawable ? <View style={{ alignItems: 'center' }}>
      <Svg width={184} height={184} viewBox="0 0 200 200" accessible={false} importantForAccessibility="no-hide-descendants">
        {groups.filter(group => new Decimal(group.value!).gt(0)).map(group => {
          const fraction = Number(group.percentage) / 100;
          const start = angle;
          angle += fraction * 2 * Math.PI;
          const color = exposureColor(group.id, theme.dark);
          if (fraction >= 1) return <Circle key={group.id} cx={100} cy={100} r={74} fill="none" stroke={color} strokeWidth={28} onPress={() => onSelect(group.id)} />;
          const gap = Math.min(0.025, (angle - start) / 4);
          const from = start + gap, to = angle - gap;
          const d = `M ${100 + 74 * Math.cos(from)} ${100 + 74 * Math.sin(from)} A 74 74 0 ${to - from > Math.PI ? 1 : 0} 1 ${100 + 74 * Math.cos(to)} ${100 + 74 * Math.sin(to)}`;
          return <Path key={group.id} d={d} fill="none" stroke={color} strokeWidth={28} onPress={() => onSelect(group.id)} />;
        })}
      </Svg>
    </View> : <Notice>{!complete ? 'Allocation percentages are unavailable until every value is known.' : 'A donut requires a positive total and no negative balances. Group values remain available below.'}</Notice>}
    <View>
      {groups.map(group => <TouchableRipple key={group.id} onPress={() => onSelect(group.id)} accessibilityRole="button" accessibilityLabel={`${group.label}: ${money(group.value)}${group.value === null ? ', known subtotal ' + money(group.knownSubtotal) : ''}${group.percentage === null ? ', percentage unavailable' : ', ' + new Decimal(group.percentage).toFixed(1) + ' percent'}. Open portfolio details`}>
        <View style={{ minHeight: 52, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: exposureColor(group.id, theme.dark) }} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="bodyLarge">{group.label}</Text>
            {group.value === null && <Text variant="bodySmall">Known subtotal: {money(group.knownSubtotal)}</Text>}
          </View>
          <View style={{ alignItems: 'flex-end', flexShrink: 1, gap: 2 }}>
            <Text style={styles.amount}>{money(group.value)}</Text>
            {group.percentage !== null && <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>{new Decimal(group.percentage).toFixed(1)}%</Text>}
          </View>
        </View>
      </TouchableRipple>)}
    </View>
  </View>;
}

const labels: Record<HistoryField, string> = { total: 'Total', investmentValue: 'Investments', cashValue: 'Cash' };
const compact = (value: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value);

export function HistoryChart({ points }: { points: WealthPoint[] }) {
  const theme = useTheme();
  const [width, setWidth] = useState(260), [selection, setSelection] = useState(points.length - 1);
  const plot = useMemo(() => historyPlot(points), [points]);
  const index = Math.max(0, Math.min(selection, points.length - 1));
  const selected = points[index];
  const colors: Record<HistoryField, string> = { total: theme.colors.onSurface, investmentValue: exposureColor('equity', theme.dark), cashValue: exposureColor('cash', theme.dark) };
  const dashes = { total: undefined, investmentValue: '7 4', cashValue: '2 4' };
  const x = (i: number) => 8 + (points.length <= 1 ? 0.5 : i / (points.length - 1)) * (width - 16);
  const y = (value: number) => 172 - (value - plot.min) / (plot.max - plot.min) * 160;
  const select = (event: GestureResponderEvent) => setSelection(Math.max(0, Math.min(points.length - 1, Math.round((event.nativeEvent.locationX - 8) / (width - 16) * (points.length - 1)))));
  if (!selected) return <Notice>No recorded history on or before this valuation date.</Notice>;
  const available = historyFields.some(field => plot.series[field].length > 0);
  return <View style={{ gap: 12 }}>
    {available ? <>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ justifyContent: 'space-between', paddingVertical: 8, minWidth: 42 }}>
          {[plot.max, (plot.max + plot.min) / 2, plot.min].map((value, i) => <Text key={i} variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>{compact(value)}</Text>)}
        </View>
        <View style={{ flex: 1 }}>
          <View onLayout={event => setWidth(event.nativeEvent.layout.width)} onStartShouldSetResponder={() => true} onResponderGrant={select} onResponderMove={select} onResponderTerminationRequest={() => true} accessible={false}>
            <Svg width={width} height={184} accessible={false} importantForAccessibility="no-hide-descendants">
              {[plot.max, (plot.max + plot.min) / 2, plot.min].map((value, i) => <Line key={i} x1={8} x2={width - 8} y1={y(value)} y2={y(value)} stroke={theme.colors.outlineVariant} />)}
              {historyFields.map(field => plot.series[field].map((segment, i) => segment.length === 1
                ? <Circle key={field + i} cx={x(segment[0].index)} cy={y(segment[0].value)} r={3} fill={colors[field]} />
                : <Path key={field + i} d={segment.map((point, j) => `${j ? 'L' : 'M'} ${x(point.index)} ${y(point.value)}`).join(' ')} fill="none" stroke={colors[field]} strokeWidth={field === 'total' ? 3 : 2} strokeDasharray={dashes[field]} />))}
              <Line x1={x(index)} x2={x(index)} y1={8} y2={176} stroke={theme.colors.outline} strokeDasharray="3 4" />
              {historyFields.map(field => selected[field] === null ? null : <Circle key={field} cx={x(index)} cy={y(Number(selected[field]))} r={4} fill={colors[field]} stroke={theme.colors.surface} strokeWidth={1.5} />)}
            </Svg>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <Text variant="labelSmall">{points[0].date}</Text><Text variant="labelSmall">{points[points.length - 1].date}</Text>
          </View>
        </View>
      </View>
      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>EUR · Changes include deposits and withdrawals.</Text>
    </> : <Notice>No values can be plotted for this period. Review missing data to complete the history.</Notice>}
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <IconButton icon="chevron-left" accessibilityLabel="Inspect previous day" disabled={index === 0} onPress={() => setSelection(index - 1)} size={24} style={{ margin: 0, width: 48, height: 48 }} />
      <Text variant="labelLarge" accessibilityLiveRegion="polite">{selected.date}</Text>
      <IconButton icon="chevron-right" accessibilityLabel="Inspect next day" disabled={index === points.length - 1} onPress={() => setSelection(index + 1)} size={24} style={{ margin: 0, width: 48, height: 48 }} />
    </View>
    {historyFields.map(field => <View key={field} style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Svg width={22} height={10} accessible={false}><Line x1={0} x2={22} y1={5} y2={5} stroke={colors[field]} strokeWidth={3} strokeDasharray={dashes[field]} /></Svg>
        <Text>{labels[field]}</Text>
      </View>
      <Text selectable style={styles.amount}>{money(selected[field])}</Text>
    </View>)}
    {points.some(point => !point.complete) && <Notice>Gaps mark unknown values. Saved observations carry forward until the next observation.</Notice>}
  </View>;
}
