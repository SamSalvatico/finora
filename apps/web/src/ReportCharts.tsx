import { useDesktop } from "./useDesktop.ts";
import { useState } from "react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, BarChart, Bar, Cell, ReferenceLine, Text,
} from "recharts";
import type { HoldingsReport, WealthPoint } from "@financial-life/domain/contracts";
import { displayDate } from "@financial-life/domain/input";
import { formatNumber, money } from "./api.ts";
import { allocationGroups, instrumentProfitLoss } from "./report-data.ts";
import type { AllocationGrouping } from "./report-data.ts";
import { allocationTable, profitLossTable } from "./report-tables.ts";
import { TableControls, SortHeader, useTableView } from "./TableControls.tsx";

export function HistoryChart({ series }: { series: WealthPoint[] }) {
  const chart = series.map(point => ({
    ...point,
    totalPlot: point.total === null ? null : Number(point.total),
    investmentPlot: point.investmentValue === null ? null : Number(point.investmentValue),
    cashPlot: point.cashValue === null ? null : Number(point.cashValue),
  }));
  return <div className="chart" role="img" aria-label="Financial assets over time: total, investments, and cash, with gaps for unknown values">
    <ResponsiveContainer width="100%" height={300} minWidth={0}>
      <LineChart data={chart} margin={{ top: 12, right: 24, left: 8, bottom: 8 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="date" tickFormatter={displayDate} minTickGap={70} />
        <YAxis width={85} tickFormatter={formatNumber} />
        <Tooltip content={({ active, label }) => {
          const point = chart.find(point => point.date === label);
          return active && point ? <div className="chart-tooltip">
            <strong>{displayDate(point.date)}</strong>
            <p>Total: {money(point.total)}</p>
            <p>Investments: {money(point.investmentValue)}</p>
            <p>Cash: {money(point.cashValue)}</p>
            {point.sources.map(source => <small key={source.component}>{source.component}: {source.date ? displayDate(source.date) : "Missing"}</small>)}
          </div> : null;
        }} />
        <Legend />
        <Line type="stepAfter" dataKey="totalPlot" name="Total (EUR)" stroke="var(--accent)" strokeWidth={2.5} dot={false} connectNulls={false} isAnimationActive={false} />
        <Line type="stepAfter" dataKey="investmentPlot" name="Investments (EUR)" stroke="var(--ink)" strokeDasharray="7 4" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
        <Line type="stepAfter" dataKey="cashPlot" name="Cash (EUR)" stroke="var(--warning)" strokeDasharray="2 4" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  </div>;
}

// Exact amounts remain in the adjacent table; native numbers are only chart geometry.
function SignedBars({ rows, profitLoss = false }: {
  rows: { id: string; label: string; amount: string | null; partial: boolean }[];
  profitLoss?: boolean;
}) {
  const desktop = useDesktop();
  const labelWidth = desktop ? 220 : 150;
  const rowHeight = desktop ? Math.max(44, ...rows.map(row => Math.ceil(row.label.length / 24) * 16 + 16)) : 38;
  const data = rows.map(row => ({ ...row, plot: row.amount === null ? null : Number(row.amount) }));
  return <div className="table-scroll" aria-hidden="true">
    <div className="grouped-chart" style={{ height: Math.max(150, rows.length * rowHeight + 45) }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 24, bottom: 8, left: 0 }} accessibilityLayer={false}>
          <CartesianGrid horizontal={false} stroke="var(--border)" />
          <XAxis type="number" tickFormatter={formatNumber} />
          <YAxis type="category" dataKey="label" width={labelWidth} tick={desktop ? ({ x, y, payload }) =>
            <Text x={Number(x) - 8} y={Number(y)} width={labelWidth - 16} textAnchor="end" verticalAnchor="middle" style={{ fontSize: 12, fill: "var(--muted)" }}>{payload.value}</Text>
            : { fontSize: 12 }} interval={desktop ? 0 : undefined} />
          <Tooltip content={({ active, payload }) => {
            const row = payload?.[0]?.payload as (typeof data)[number] | undefined;
            return active && row ? <div className="chart-tooltip"><strong>{row.label}</strong><p>{money(row.amount)}{row.partial ? " · known subtotal, incomplete" : ""}</p></div> : null;
          }} />
          <ReferenceLine x={0} stroke="var(--muted)" />
          <Bar dataKey="plot" name="EUR" isAnimationActive={false} maxBarSize={22}>
            {data.map(row => <Cell key={row.id} fill={profitLoss && Number(row.amount) < 0 ? "var(--error)" : "var(--accent)"} fillOpacity={row.partial ? 0.55 : 1} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  </div>;
}

export function AllocationReport({ report }: { report: HoldingsReport }) {
  const [grouping, setGrouping] = useState<AllocationGrouping>("exposure");
  const groups = allocationGroups(report, grouping);
  const definition = allocationTable(groups);
  const view = useTableView(definition, groups);
  const percentages = groups.length > 0 && groups.every(group => group.percentage !== null);
  return <>
    <label className="field field-short">Allocation grouping
      <select value={grouping} onChange={event => setGrouping(event.target.value as AllocationGrouping)}>
        <option value="exposure">Exposure</option><option value="assetType">Asset type</option>
        <option value="account">Account</option><option value="instrument">Instrument</option>
      </select>
    </label>
    <p className="field-help">Recorded values at {displayDate(report.date)}. Instrument values combine selected accounts. Exposure uses current classifications, without a look-through breakdown.</p>
    {!percentages && <p className="field-help">Percentages are unavailable when selected values are missing, any selected balance is negative, or the total is zero.</p>}
    {groups.length ? <>
      {groups.some(group => group.value === null) && <p className="incomplete">Partial bars show known subtotals. Missing amounts are not zero.</p>}
      <SignedBars rows={groups.map(group => ({ id: group.id, label: group.label, amount: group.value ?? group.knownSubtotal, partial: group.value === null }))} />
      <TableControls definition={definition} view={view} reportOnly />
      <div className="table-scroll"><table aria-label="Allocation values">
        <thead><tr>{definition.fields.map((field, index) => <SortHeader key={field.id} field={field} view={view} className={index ? "numeric" : undefined}>{field.label}</SortHeader>)}</tr></thead>
        <tbody>{view.rows.map(group => <tr key={group.id}>
          <td>{group.label}</td>
          <td className="numeric">{money(group.value)}{group.value === null && <small>Known subtotal: {money(group.knownSubtotal)} · incomplete</small>}</td>
          <td className="numeric">{group.percentage === null ? "Unavailable" : formatNumber(group.percentage) + "%"}</td>
        </tr>)}</tbody>
      </table></div>
    </> : <><TableControls definition={definition} view={view} reportOnly /><p className="empty">No assets in this selection. Change the date or filters, then update reports.</p></>}
  </>;
}

export function ProfitLossReport({ report }: { report: HoldingsReport }) {
  const groups = instrumentProfitLoss(report);
  const definition = profitLossTable(groups);
  const view = useTableView(definition, groups);
  return <>
    <p>Accumulated unrealized profit/loss at {displayDate(report.date)}, including purchases before the From date. Before sale fees and taxes; excludes dividends and coupons.</p>
    <p className="field-help">This is not profit/loss earned within the selected period or total investment return. Fully sold holdings remain in the detailed records.</p>
    {groups.length ? <>
      {groups.some(group => group.unrealizedProfitLoss === null) && <p className="incomplete">Full investment profit/loss is unavailable. Partial bars show only the known profit/loss of priced holdings.</p>}
      <SignedBars profitLoss rows={groups.map(group => ({ id: group.instrumentId, label: group.instrumentName, amount: group.unrealizedProfitLoss ?? group.knownProfitLoss, partial: group.unrealizedProfitLoss === null }))} />
      <TableControls definition={definition} view={view} reportOnly />
      <div className="table-scroll"><table aria-label="Instrument unrealized profit/loss">
        <thead><tr>{definition.fields.map((field, index) => <SortHeader key={field.id} field={field} view={view} className={index ? "numeric" : undefined}>{field.label}</SortHeader>)}</tr></thead>
        <tbody>{view.rows.map(group => <tr key={group.instrumentId}>
          <td>{group.instrumentName}</td><td className="numeric">{money(group.remainingCost)}</td>
          <td className="numeric">{money(group.unrealizedProfitLoss)}{group.unrealizedProfitLoss === null && <small>Known profit/loss: {money(group.knownProfitLoss)} · incomplete</small>}</td>
        </tr>)}</tbody>
      </table></div>
    </> : <><TableControls definition={definition} view={view} reportOnly /><p className="empty">No open investment holdings at this date. Choose another date or account, then update reports.</p></>}
  </>;
}
