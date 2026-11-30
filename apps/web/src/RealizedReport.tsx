import type { RealizedAmounts, RealizedGroup, RealizedReport as Report } from "@financial-life/domain/realized";
import { displayDate } from "@financial-life/domain/input";
import { money, formatNumber } from "./api.ts";
import { TableControls, SortHeader, useTableView } from "./TableControls.tsx";
import { realizedAmountFields, realizedDisposalsTable, realizedGroupTable } from "./realized-tables.ts";

function percentage(value: string | null) { return value === null ? "Not available" : formatNumber(value) + "%"; }
function AmountCells({ row }: { row: RealizedAmounts }) {
  return <>{realizedAmountFields().map(field => <td key={field.id} className="numeric">{field.id === "percentage" ? percentage(row.percentage) : money(row[field.id as keyof Omit<RealizedAmounts, "percentage">])}</td>)}</>;
}
function SummaryTable({ rows, grouping }: { rows: RealizedGroup[]; grouping: "instrument" | "account" }) {
  const definition = realizedGroupTable(rows, grouping), view = useTableView(definition, rows);
  return <>
    <h3>By {grouping}</h3>
    <TableControls definition={definition} view={view} reportOnly />
    <div className="table-scroll"><table aria-label={definition.label}>
      <thead><tr>{definition.fields.map((field, index) => <SortHeader key={field.id} field={field} view={view} className={index ? "numeric" : undefined}>{field.label}</SortHeader>)}</tr></thead>
      <tbody>{view.rows.map(row => <tr key={row.id}><td>{row.name}</td><AmountCells row={row} /></tr>)}</tbody>
    </table></div>
  </>;
}
export function RealizedReport({ report }: { report: Report }) {
  const definition = realizedDisposalsTable(report.disposals), view = useTableView(definition, report.disposals);
  return <>
    <p>Sales and redemptions from {displayDate(report.from)} through {displayDate(report.to)}, including both dates. Earlier purchases supply weighted-average cost.</p>
    <p className="field-help">Calculated from recorded transactions, including fully sold holdings and closed accounts. Prices, cash snapshots, and Include cash do not affect this result.</p>
    <dl className="comparison">
      <div><dt>Realized profit/loss</dt><dd data-testid="realized-profit-loss-total">{money(report.total.profitLoss)}</dd></div>
      <div><dt>Profit/loss on allocated cost</dt><dd data-testid="realized-profit-loss-percentage">{percentage(report.total.percentage)}</dd></div>
      <div><dt>Net disposal proceeds</dt><dd>{money(report.total.netProceeds)}</dd></div>
      <div><dt>Allocated purchase cost</dt><dd>{money(report.total.allocatedCost)}</dd></div>
      <div><dt>Disposal fees</dt><dd>{money(report.total.fees)}</dd></div>
    </dl>
    <p className="field-help">Percentages use total allocated purchase cost and are not annualized. When allocated cost is zero, the percentage is not available.</p>
    <div className="notice"><p>Separate dividends and coupons are excluded. Income or tax amounts embedded in recorded settlement totals affect this result. This is not a tax calculation or total investment return.</p></div>
    <p className="field-help">Actual settlement totals already include fees. Otherwise, net proceeds equal the quoted value minus disposal fees; net proceeds can be negative.</p>
    {!report.disposals.length ? <p className="empty">No sales or redemptions match this report period and filters. Choose another period, account, or asset type, then update reports.</p> : <>
      <SummaryTable rows={report.byInstrument} grouping="instrument" />
      <SummaryTable rows={report.byAccount} grouping="account" />
      <h3>Individual disposals</h3>
      <p className="field-help">Rows follow recorded date and transaction order. Open record details to check the transaction ID and same-day order.</p>
      <TableControls definition={definition} view={view} reportOnly />
      <div className="table-scroll"><table aria-label={definition.label}>
        <thead><tr>{definition.fields.map((field, index) => <SortHeader key={field.id} field={field} view={view} className={index >= 4 ? "numeric" : undefined}>{field.label}</SortHeader>)}</tr></thead>
        <tbody>{view.rows.map(row => <tr key={row.transactionId}>
          <td>{displayDate(row.date)}<details className="record-details"><summary>Record details</summary><p>Transaction ID: {row.transactionId}</p><p>Same-day order: {row.withinDayOrder}</p></details></td>
          <td>{row.accountName}</td><td>{row.instrumentName}</td><td>{row.action === "sell" ? "Sale" : "Redemption"}</td>
          <td className="numeric">{formatNumber(row.quantity)}</td><AmountCells row={row} />
          <td className="numeric">{row.actualTotal === null ? "Calculated from quote" : money(row.actualTotal)}</td>
        </tr>)}</tbody>
      </table></div>
    </>}
  </>;
}
