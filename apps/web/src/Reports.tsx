import type { ReturnReport } from "@financial-life/domain/returns";
import { InvestmentReturnReport } from "./InvestmentReturnReport.tsx";
import type { RealizedReport as RealizedReportData } from "@financial-life/domain/realized";
import { RealizedReport } from "./RealizedReport.tsx";
import { DateInput } from "./DateInput.tsx";
import { useDesktop } from "./useDesktop.ts";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type {
  Account,
  HoldingsReport,
  WealthPoint,
  PeriodComparison,
} from "@financial-life/domain/contracts";
import { assetTypes, exposureLabels } from "@financial-life/domain/contracts";
import { displayDate, parseDate } from "@financial-life/domain/input";
import { request, money, formatNumber } from "./api.ts";
import { AllocationReport, HistoryChart, ProfitLossReport } from "./ReportCharts.tsx";
import { reportRange, type RangePreset } from "./report-data.ts";
import { holdingsTable, cashValuationsTable, wealthTable } from "./report-tables.ts";
import { TableControls, SortHeader, useTableView } from "./TableControls.tsx";

function ReportSection({ id, title, context, initialOpen = false, children }: {
  id: string; title: string; context: string; initialOpen?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(initialOpen);
  return <details className="report-section" data-report={id} open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary><h2>{title}</h2><span className="report-section-context">{context}</span></summary>
    <div className="report-section-content">{children}</div>
  </details>;
}

export function Reports({
  accounts,
  revision,
}: {
  accounts: Account[];
  revision: number;
}) {
  const desktop = useDesktop();
  const [initialRange] = useState(() => reportRange("12months", new Date()));
  const [from, setFrom] = useState(displayDate(initialRange.from)),
    [to, setTo] = useState(displayDate(initialRange.to)),
    [account, setAccount] = useState(""),
    [asset, setAsset] = useState(""),
    [cash, setCash] = useState(true);
  const [report, setReport] = useState<HoldingsReport | null>(null),
    [series, setSeries] = useState<WealthPoint[]>([]),
    [comparison, setComparison] = useState<PeriodComparison | null>(null),
    [returns, setReturns] = useState<ReturnReport | null>(null),
    [realized, setRealized] = useState<RealizedReportData | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  const serial = useRef(0);
  const [appliedScope, setAppliedScope] = useState("");
  async function load(preset?: RangePreset | "history") {
    const sequence = ++serial.current;
    setLoading(true);
    setError("");
    try {
      const filter = new URLSearchParams({ includeCash: String(cash) });
      if (account) filter.set("accountIds", account);
      if (asset) filter.set("assetTypes", asset);
      let start: string, end: string;
      if (preset === "history") {
        const history = await request<{ from: string | null; to: string | null }>(
          "/api/reports/history?" + filter,
        );
        if (sequence !== serial.current) return;
        if (!history.from || !history.to)
          throw new Error("No recorded history matches these filters.");
        start = history.from;
        const today = reportRange("12months", new Date()).to;
        end = history.to > today ? history.to : today;
        setFrom(displayDate(start));
        setTo(displayDate(end));
      } else if (preset) {
        const dates = reportRange(preset, new Date());
        start = dates.from;
        end = dates.to;
        setFrom(displayDate(start));
        setTo(displayDate(end));
      } else {
        start = parseDate(from);
        end = parseDate(to);
      }
      const range = new URLSearchParams(filter);
      range.set("from", start);
      range.set("to", end);
      const held = new URLSearchParams(filter);
      held.set("date", end);
      const [r, s, c, realizedResult, returnResult] = await Promise.all([
        request<HoldingsReport>("/api/reports/holdings?" + held),
        request<WealthPoint[]>("/api/reports/wealth?" + range),
        request<PeriodComparison>("/api/reports/comparison?" + range),
        request<RealizedReportData>("/api/reports/realized?" + range),
        request<ReturnReport>("/api/reports/returns?" + range),
      ]);
      if (sequence === serial.current) {
        setReport(r);
        setSeries(s);
        setComparison(c);
        setRealized(realizedResult);
        setReturns(returnResult);
        setAppliedScope(`${account ? accounts.find(a => a.id === account)?.name ?? account : "All accounts"} · ${asset ? asset.toUpperCase() : "All investments"} · ${cash ? "Cash included" : "Cash excluded"}`);
      }
    } catch (e) {
      if (sequence === serial.current) setError((e as Error).message);
    } finally {
      if (sequence === serial.current) setLoading(false);
    }
  }
  useEffect(() => {
    void load();
    return () => {
      serial.current++;
    };
  }, [revision]);
  const holdingsDefinition = holdingsTable(report?.holdings ?? []);
  const cashDefinition = cashValuationsTable(report?.cash ?? []);
  const wealthDefinition = wealthTable(series);
  const holdingsView = useTableView(holdingsDefinition, report?.holdings ?? []);
  const cashView = useTableView(cashDefinition, report?.cash ?? []);
  const wealthView = useTableView(wealthDefinition, series);
  const sourceDates = report ? report.sources.map(source => source.date).filter((date): date is string => !!date).sort() : [];
  const periodComparison = (comparison && (
  <>
    <h2>Period comparison</h2>
    <p>
      Wealth change includes new savings; it is not investment return.
    </p>
    <dl className="comparison">
      <div>
        <dt>Starting value · {displayDate(comparison.from)}</dt>
        <dd>{money(comparison.startingValue)}</dd>
      </div>
      <div>
        <dt>Ending value · {displayDate(comparison.to)}</dt>
        <dd>{money(comparison.endingValue)}</dd>
      </div>
      <div>
        <dt>Absolute wealth change</dt>
        <dd>{money(comparison.absoluteChange)}</dd>
      </div>
      <div>
        <dt>Percentage wealth change</dt>
        <dd>
          {comparison.percentageChange === null
            ? "Unavailable"
            : formatNumber(comparison.percentageChange) + "%"}
        </dd>
      </div>
    </dl>
    {comparison.reason && (
      <div className="notice">
        <p>
          {comparison.absoluteChange === null
            ? "Full wealth change is unavailable. Required observations are missing at the dates below."
            : `${comparison.reason}. Percentage change is unavailable.`}
        </p>
        {[
          { label: "Start date", date: comparison.from, id: "comparison-start" },
          { label: "End date", date: comparison.to, id: "comparison-end" },
        ].map(({ label, date, id }) => {
          const point = series.find((point) => point.date === date);
          return point && point.missing.length > 0 ? (
            <section key={id} aria-labelledby={id}>
              <h3 id={id}>{label} · {displayDate(date)}</h3>
              <ul>
                {point.missing.map((reason) => <li key={reason}>{reason}</li>)}
              </ul>
              <p>Add observations dated on or before {displayDate(date)}.</p>
            </section>
          ) : null;
        })}
      </div>
    )}
  </>
));
  return (
    <section>
      <h1>Reports</h1>
      <p>
        Review changes in recorded financial assets. Allocation, holdings, and
        unrealized profit/loss use the To date.
      </p>
      <form
        className="report-filters"
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <label className="field-date">
          From date
          <DateInput label="From date" aria-describedby="report-date-help" value={from} onChange={setFrom} />
        </label>
        <label className="field-date">
          To date
          <DateInput label="To date" aria-describedby="report-date-help" value={to} onChange={setTo} />
        </label>
        <label>
          Report account
          <select value={account} onChange={(e) => setAccount(e.target.value)}>
            <option value="">All accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Report asset type
          <select value={asset} onChange={(e) => setAsset(e.target.value)}>
            <option value="">All investments</option>
            {assetTypes.map((t) => (
              <option key={t} value={t}>
                {t.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={cash}
            onChange={(e) => setCash(e.target.checked)}
          />
          Include cash
        </label>
        <button className="primary" disabled={loading}>
          Update reports
        </button>
      </form>
      <div className="report-shortcuts" role="group" aria-label="Report date shortcuts">
        <button type="button" disabled={loading} onClick={() => void load("12months")}>Last 12 months</button>
        <button type="button" disabled={loading} onClick={() => void load("month")}>This month</button>
        <button type="button" disabled={loading} onClick={() => void load("year")}>This year</button>
        <button type="button" disabled={loading} onClick={() => void load("history")}>All recorded history</button>
      </div>
      <p id="report-date-help" className="field-help">Update reports to apply the selected filters.</p>
      {error && (
        <p className="error-list" role="alert">
          {error}
          {report
            ? " Showing the previous report until a valid update succeeds."
            : ""}
        </p>
      )}
      {loading && (
        <p role="status" className="loading">
          Loading recorded history…
        </p>
      )}
      {report && (
        <div aria-busy={loading} className={loading ? "report-pending" : ""}>
          {desktop ? <div className="report-summary">
            <div className="section-heading">
              <h2>Holdings at {displayDate(report.date)}</h2>
              <p data-testid="valuation-status" className={report.complete ? "complete" : "incomplete"}>
                {report.complete ? "Complete recorded valuation" : "Incomplete recorded valuation"}
              </p>
            </div>
            <p className="field-help">Applied filters: {appliedScope}</p>
            <p className="field-help"><strong>Observation dates:</strong> {sourceDates.length
              ? `${displayDate(sourceDates[0])}${sourceDates[0] !== sourceDates.at(-1) ? ` – ${displayDate(sourceDates.at(-1)!)}` : ""}`
              : "No price or cash observations in this selection."} · Source dates appear in the tables below.</p>
            <p className="field-help">Completeness means required recorded values are available. It does not measure observation age.</p>
          </div> : <>
          <div className="section-heading">
            <h2>Holdings at {displayDate(report.date)}</h2>
            <p
              data-testid="valuation-status"
              className={report.complete ? "complete" : "incomplete"}
            >
              {report.complete
                ? "Complete recorded valuation"
                : "Incomplete recorded valuation"}
            </p>
          </div>
          <p className="field-help">Applied filters: {appliedScope}</p>
          <div className="observation-context">
            <p><strong>Observation dates:</strong> {sourceDates.length
              ? `${displayDate(sourceDates[0])}${sourceDates[0] !== sourceDates.at(-1) ? ` – ${displayDate(sourceDates.at(-1)!)}` : ""}`
              : "No price or cash observations in this selection."}</p>
            <p className="field-help">Completeness means the required recorded values are available. It does not measure observation age. Source dates appear in the tables below.</p>
          </div>
          </>}
          <div className="totals">
            <p>
              <span>
                {report.complete
                  ? "Tracked financial assets"
                  : "Known subtotal · incomplete"}
              </span>
              <strong>
                {money(report.complete ? report.total : report.knownSubtotal)}
              </strong>
            </p>
            <p>
              <span>Remaining purchase cost</span>
              <strong>{money(report.purchaseCost)}</strong>
            </p>
            <p>
              <span>Unrealized profit / loss</span>
              <strong>{money(report.unrealizedProfitLoss)}</strong>
              <small>Before sale fees and taxes</small>
            </p>
          </div>
          {report.missing.length > 0 && (
            <div className="notice">
              {report.missing.map((reason) => (
                <p key={reason}>{reason}</p>
              ))}
            </div>
          )}
          {desktop && comparison?.reason && <p className="notice">
            {comparison.absoluteChange === null ? "Period wealth change is unavailable because required observations are missing." : `${comparison.reason}. Percentage wealth change is unavailable.`} See Period comparison below for details.
          </p>}
          {!desktop && periodComparison}
          <ReportSection id="history" title="Asset history" initialOpen context={`${comparison ? displayDate(comparison.from) : ""} – ${displayDate(report.date)} · ${series.filter(point => point.complete).length}/${series.length} complete dates`}>
            {!desktop && <h3>Financial assets over time</h3>}
            {desktop ? <p>End-of-day step values. Gaps mean a required observation is missing. Cash uses the latest end-of-day snapshot plus selected later transaction adjustments.</p> : <><p>End-of-day step values. Gaps mean a required observation is missing. Source dates appear in Holdings and source observations.</p><p>Cash uses the latest end-of-day snapshot plus selected later transaction adjustments.</p></>}
            <HistoryChart series={series} />
          </ReportSection>
          {desktop && periodComparison}
          <ReportSection id="allocation" title="Allocation and concentration" context={`${displayDate(report.date)} · ${report.complete ? money(report.total) : "Incomplete valuation"}`}>
            <AllocationReport report={report} />
          </ReportSection>
          <ReportSection id="profit-loss" title="Unrealized profit/loss" context={`${displayDate(report.date)} · ${money(report.unrealizedProfitLoss)}`}>
            <ProfitLossReport report={report} />
          </ReportSection>
          {returns && <ReportSection id="investment-return" title="Investment return" context={`${displayDate(returns.from)} – ${displayDate(returns.to)} · ${money(returns.total.gain)}`}><InvestmentReturnReport report={returns}/></ReportSection>}
          {realized && <ReportSection id="realized-profit-loss" title="Realized profit/loss" context={`${displayDate(realized.from)} – ${displayDate(realized.to)} · ${money(realized.total.profitLoss)}`}>
            <RealizedReport report={realized} />
          </ReportSection>}
          <ReportSection id="holdings" title="Holdings and source observations" context={`${displayDate(report.date)} · ${report.holdings.length} holdings · ${report.cash.length} cash balances · ${report.complete ? "Complete" : "Incomplete"}`}>
          <TableControls definition={holdingsDefinition} view={holdingsView} reportOnly />
          <div className="table-scroll">
            <table aria-label="Dated holdings">
              <thead>
                <tr>
                  <SortHeader field={holdingsDefinition.fields.find(field => field.id === "instrumentName")!} view={holdingsView}>Account / instrument</SortHeader>
                  <SortHeader field={holdingsDefinition.fields.find(field => field.id === "quantity")!} view={holdingsView}>Quantity / nominal</SortHeader>
                  <SortHeader field={holdingsDefinition.fields.find(field => field.id === "averageCost")!} view={holdingsView}>Average cost</SortHeader>
                  <SortHeader field={holdingsDefinition.fields.find(field => field.id === "remainingCost")!} view={holdingsView}>Purchase cost</SortHeader>
                  <SortHeader field={holdingsDefinition.fields.find(field => field.id === "value")!} view={holdingsView}>Recorded value</SortHeader>
                  <SortHeader field={holdingsDefinition.fields.find(field => field.id === "unrealizedProfitLoss")!} view={holdingsView}>Unrealized P/L</SortHeader>
                  <SortHeader field={holdingsDefinition.fields.find(field => field.id === "quote")!} view={holdingsView}>Recorded quote</SortHeader>
                  <SortHeader field={holdingsDefinition.fields.find(field => field.id === "priceDate")!} view={holdingsView}>Price date</SortHeader>
                </tr>
              </thead>
              <tbody>
                {holdingsView.rows.map((h) => (
                  <tr key={h.accountId + h.instrumentId}>
                    <td>
                      {h.instrumentName}
                      <small>
                        {h.accountName} · {h.assetType} · {exposureLabels[h.exposure]}
                      </small>
                    </td>
                    <td className="numeric">
                      {formatNumber(h.quantity)}
                      {h.quotation === "percentage" ? " nominal" : ""}
                    </td>
                    <td className="numeric">
                      {formatNumber(h.averageCost)}
                    </td>
                    <td className="numeric">{money(h.remainingCost)}</td>
                    <td className="numeric">{money(h.value)}</td>
                    <td className="numeric">{money(h.unrealizedProfitLoss)}</td>
                    <td className="numeric">
                      {formatNumber(h.quote)}
                      {h.quote !== null && <small>{h.quotation === "percentage" ? "% of nominal" : "EUR per unit"}</small>}
                    </td>
                    <td>
                      {h.priceDate
                        ? displayDate(h.priceDate)
                        : h.quantity === "0"
                          ? "Not needed"
                          : "Missing"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!report.holdings.length && (
            <p className="empty">
              No investment holdings in this date and filter selection. Choose another date or account, then update reports.
            </p>
          )}
          <h3>Cash balances and source snapshots</h3>
          <p className="field-help">Calculated balances include selected transaction adjustments after the snapshot date. Other cash movements can be missing. Snapshot dates remain the original observation dates.</p>
          <TableControls definition={cashDefinition} view={cashView} reportOnly />
          {!report.cash.length && <p className="empty">No cash balances in this report selection. Change report settings to include cash.</p>}
          {report.cash.length > 0 && (
            <>
              <div className="table-scroll">
                <table aria-label="Cash valuations">
                  <thead>
                    <tr>
                      <SortHeader field={cashDefinition.fields.find(field => field.id === "accountId")!} view={cashView}>Account</SortHeader>
                      <SortHeader field={cashDefinition.fields.find(field => field.id === "value")!} view={cashView}>Balance</SortHeader>
                      <SortHeader field={cashDefinition.fields.find(field => field.id === "sourceDate")!} view={cashView}>Snapshot date</SortHeader>
                    </tr>
                  </thead>
                  <tbody>
                    {cashView.rows.map((c) => (
                      <tr key={c.accountId}>
                        <td>{c.accountName}</td>
                        <td className="numeric">{c.value === null ? "Unknown" : money(c.value)}{c.calculated && <small>Calculated</small>}</td>
                        <td>
                          {c.sourceDate ? displayDate(c.sourceDate) : "Missing"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <h3>Underlying observations · {series.length} dates</h3>
          <TableControls definition={wealthDefinition} view={wealthView} reportOnly />
            <div className="table-scroll date-table">
              <table aria-label="Wealth observations">
                <thead>
                  <tr>
                    <SortHeader field={wealthDefinition.fields.find(field => field.id === "date")!} view={wealthView}>Date</SortHeader>
                    <SortHeader field={wealthDefinition.fields.find(field => field.id === "investmentValue")!} view={wealthView}>Investments</SortHeader>
                    <SortHeader field={wealthDefinition.fields.find(field => field.id === "cashValue")!} view={wealthView}>Cash</SortHeader>
                    <SortHeader field={wealthDefinition.fields.find(field => field.id === "total")!} view={wealthView}>Combined valuation</SortHeader>
                    <th>Source observations</th>
                  </tr>
                </thead>
                <tbody>
                  {wealthView.rows.map((point) => (
                    <tr key={point.date}>
                      <td>{displayDate(point.date)}</td>
                      <td className="desktop-numeric">{money(point.investmentValue)}</td>
                      <td className="desktop-numeric">{money(point.cashValue)}</td>
                      <td className="desktop-numeric">
                        {point.complete
                          ? money(point.total)
                          : "Incomplete · known subtotal " +
                            money(point.knownSubtotal)}
                      </td>
                      <td>
                        {point.sources.map((s) => (
                          <small key={s.component}>
                            {s.component}:{" "}
                            {s.date ? displayDate(s.date) : "Missing"}
                          </small>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ReportSection>
        </div>
      )}
    </section>
  );
}
