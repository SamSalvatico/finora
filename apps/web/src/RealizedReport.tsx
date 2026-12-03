import type { RealizedAmounts, RealizedReport as Report } from "@financial-life/domain/realized";
import { displayDate } from "@financial-life/domain/input";
import { money, formatNumber } from "./api.ts";
import { TableControls, SortHeader, useTableView } from "./TableControls.tsx";
import { realizedAmountFields, realizedDisposalsTable } from "./realized-tables.ts";

function percentage(value: string | null) { return value === null ? "Not available" : formatNumber(value) + "%"; }
function AmountCells({ row }: { row: RealizedAmounts }) {
  return <>{realizedAmountFields().map(field => <td key={field.id} className="numeric">{field.id === "percentage" ? percentage(row.percentage) : money(row[field.id as keyof Omit<RealizedAmounts, "percentage">])}</td>)}</>;
}
export function RealizedReport({ report }: { report: Report }) {
  const definition = realizedDisposalsTable(report.disposals), view = useTableView(definition, report.disposals);
  return <>
    <dl className="comparison">
      <div><dt>Realized profit/loss</dt><dd data-testid="realized-profit-loss-total">{money(report.total.profitLoss)}</dd></div>
      <div><dt>Profit/loss on allocated cost</dt><dd data-testid="realized-profit-loss-percentage">{percentage(report.total.percentage)}</dd></div>
    </dl>
    {!report.disposals.length ? <p className="empty">No sales or redemptions in this period.</p> : <>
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
