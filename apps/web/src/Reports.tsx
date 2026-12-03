import type { ReturnReport } from "@financial-life/domain/returns";
import { InvestmentReturnReport } from "./InvestmentReturnReport.tsx";
import type { RealizedReport as RealizedReportData } from "@financial-life/domain/realized";
import { RealizedReport } from "./RealizedReport.tsx";
import { DateInput } from "./DateInput.tsx";
import { InstrumentDetails, type InstrumentSelection } from "./InstrumentDetails.tsx";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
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

type ReportPeriod = { from: string; to: string };
type ReportSettings = ReportPeriod & { accountId: string; asset: string; cash: boolean };
type ReportOrigin = { draft: ReportSettings; applied: ReportSettings; openSections: string[] };
type ReportLoad = {
  preset?: RangePreset | "history";
  settings?: ReportSettings;
  periodBeforeDrag?: ReportPeriod;
  refresh?: boolean;
};

function selectedInstrument(): InstrumentSelection | null {
  const query = new URLSearchParams(location.search);
  const id = query.get("instrument");
  if (query.get("view") !== "reports" || !id) return null;
  const dates = reportRange("12months", new Date());
  return { id, from: query.get("from") || dates.from, to: query.get("to") || dates.to, accountId: query.get("accountId") ?? "" };
}

function ReportSection({ id, title, context, initialOpen = false, children }: {
  id: string; title: string; context?: string; initialOpen?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(initialOpen);
  return <details className="report-section" data-report={id} open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary><h2>{title}</h2>{context && <span className="report-section-context">{context}</span>}</summary>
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
  const [instrument, setInstrument] = useState(selectedInstrument);
  const [initialRange] = useState(() => instrument ?? reportRange("12months", new Date()));
  const [origin] = useState<ReportOrigin | undefined>(() => instrument ? window.history.state?.finoraReportOrigin : undefined);
  const previousLink = useRef<HTMLAnchorElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reports = useRef<HTMLElement>(null);
  const focusOnReturn = useRef(false);
  useEffect(() => {
    const update = () => setInstrument(selectedInstrument());
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  useEffect(() => {
    if (!instrument && focusOnReturn.current) {
      focusOnReturn.current = false;
      (previousLink.current?.isConnected ? previousLink.current : heading.current)?.focus();
    }
  }, [instrument]);
  const [from, setFrom] = useState(origin?.draft.from ?? displayDate(initialRange.from)),
    [to, setTo] = useState(origin?.draft.to ?? displayDate(initialRange.to)),
    [account, setAccount] = useState(origin?.draft.accountId ?? instrument?.accountId ?? ""),
    [asset, setAsset] = useState(origin?.draft.asset ?? ""),
    [cash, setCash] = useState(origin?.draft.cash ?? true),
    [sourceOpen, setSourceOpen] = useState(origin?.openSections.includes("holdings") ?? false);
  const [report, setReport] = useState<HoldingsReport | null>(null),
    [series, setSeries] = useState<WealthPoint[]>([]),
    [comparison, setComparison] = useState<PeriodComparison | null>(null),
    [returns, setReturns] = useState<ReturnReport | null>(null),
    [realized, setRealized] = useState<RealizedReportData | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  const serial = useRef(0);
  const [applied, setApplied] = useState<ReportSettings>();
  const [previousPeriod, setPreviousPeriod] = useState<ReportPeriod>();
  async function load({ preset, settings, periodBeforeDrag, refresh = false }: ReportLoad = {}) {
    const sequence = ++serial.current;
    setLoading(true);
    setError("");
    try {
      const scope = settings ?? { accountId: account, asset, cash };
      const filter = new URLSearchParams({ includeCash: String(scope.cash) });
      if (scope.accountId) filter.set("accountIds", scope.accountId);
      if (scope.asset) filter.set("assetTypes", scope.asset);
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
        start = settings?.from ?? parseDate(from);
        end = settings?.to ?? parseDate(to);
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
        setApplied({ ...scope, from: start, to: end });
        const periodChanged = applied?.from !== start || applied?.to !== end;
        if (periodChanged || (!refresh && !periodBeforeDrag)) setPreviousPeriod(periodBeforeDrag);
      }
    } catch (e) {
      if (sequence === serial.current) setError((e as Error).message);
    } finally {
      if (sequence === serial.current) setLoading(false);
    }
  }
  function applyChartPeriod(settings: ReportSettings, periodBeforeDrag?: ReportPeriod) {
    setFrom(displayDate(settings.from));
    setTo(displayDate(settings.to));
    void load({ settings, periodBeforeDrag });
  }
  useEffect(() => {
    void load({ settings: applied ? undefined : origin?.applied, refresh: true });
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
  const missingDates = series.filter(point => point.missing.length && (point.date === comparison?.from || point.date === report?.date));
  const incompleteHistory = series.some(point => !point.complete);
  const initiallyOpen = (id: string) => origin?.openSections.includes(id) ?? id === "history";

  function instrumentLink(id: string, name: string) {
    if (!applied) return name;
    const selection = { id, from: applied.from, to: applied.to, accountId: applied.accountId };
    const href = "?" + new URLSearchParams({ view: "reports", instrument: id, from: selection.from, to: selection.to, accountId: selection.accountId });
    return <a href={href} onClick={event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      previousLink.current = event.currentTarget;
      focusOnReturn.current = true;
      const openSections = Array.from(reports.current?.querySelectorAll<HTMLDetailsElement>("details[data-report][open]") ?? [], node => node.dataset.report!);
      const finoraReportOrigin: ReportOrigin = { draft: { from, to, accountId: account, asset, cash }, applied, openSections };
      window.history.pushState({ finoraReportOrigin }, "", href);
      setInstrument(selection);
    }}>{name}</a>;
  }

  function backToReports(event: MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    focusOnReturn.current = true;
    if (window.history.state?.finoraReportOrigin) window.history.back();
    else {
      window.history.replaceState(null, "", "?view=reports");
      setInstrument(null);
    }
  }

  return <>
    {instrument && <InstrumentDetails key={instrument.id} selection={instrument} accounts={accounts} revision={revision} onBack={backToReports} />}
    <section ref={reports} hidden={!!instrument}>
      <h1 ref={heading} tabIndex={-1}>Reports</h1>
      <p className="report-intro">Compare recorded cash and investments over time.</p>
      <form
        className="report-filters"
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <label className="field-date">
          From date
          <DateInput label="From date" value={from} onChange={setFrom} />
        </label>
        <label className="field-date">
          To date
          <DateInput label="To date" value={to} onChange={setTo} />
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
        <button type="button" disabled={loading} onClick={() => void load({ preset: "6months" })}>Last 6 months</button>
        <button type="button" disabled={loading} onClick={() => void load({ preset: "12months" })}>Last 12 months</button>
        <button type="button" disabled={loading} onClick={() => void load({ preset: "month" })}>This month</button>
        <button type="button" disabled={loading} onClick={() => void load({ preset: "year" })}>This year</button>
        <button type="button" disabled={loading} onClick={() => void load({ preset: "history" })}>All recorded history</button>
      </div>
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
          {applied && <p className="field-help">{displayDate(applied.from)} – {displayDate(applied.to)} · {applied.accountId ? accounts.find(account => account.id === applied.accountId)?.name ?? applied.accountId : "All accounts"} · {applied.asset ? applied.asset.toUpperCase() : "All investments"} · {applied.cash ? "Cash included" : "Cash excluded"}</p>}
          <dl className="comparison">
            <div>
              <dt>Starting value</dt>
              <dd>{money(comparison?.startingValue)}</dd>
            </div>
            <div className="comparison-ending">
              <dt>{report.complete ? "Ending value" : "Ending value · known subtotal"}</dt>
              <dd data-testid="report-ending-value">{money(report.complete ? report.total : report.knownSubtotal)}</dd>
            </div>
            <div>
              <dt>Wealth change</dt>
              <dd data-testid="report-wealth-change">{money(comparison?.absoluteChange)}{comparison?.percentageChange != null && <> · {formatNumber(comparison.percentageChange)}%</>}</dd>
            </div>
          </dl>
          {incompleteHistory && <div className="notice" data-testid="valuation-status">
            <p>{!report.complete ? "Incomplete valuation." : "Some dates have missing observations."}{comparison?.absoluteChange === null && " Wealth change is unavailable."}</p>
            {!!missingDates.length && <details className="record-details">
              <summary>Missing observations</summary>
              {missingDates.map(point => <section key={point.date} aria-label={`${point.date === report.date ? "End" : "Start"} date · ${displayDate(point.date)}`}>
                <h3>{displayDate(point.date)}</h3>
                <ul>{point.missing.map(reason => <li key={reason}>{reason}</li>)}</ul>
              </section>)}
            </details>}
          </div>}
          {comparison?.percentageChange === null && comparison.absoluteChange !== null && <p className="field-help">Starting value is zero. Percentage change is unavailable.</p>}
          <ReportSection id="history" title="Asset history" initialOpen={initiallyOpen("history")}>
            {series.length > 1 && <div className="history-chart-controls">
              <span className="field-help history-chart-hint">Drag across the chart to select dates.</span>
              {applied && previousPeriod && <button type="button" disabled={loading}
                onClick={event => {
                  if (document.activeElement === event.currentTarget) {
                    event.currentTarget.closest("details")?.querySelector("summary")?.focus();
                  }
                  applyChartPeriod({ ...applied, ...previousPeriod });
                }}>
                Restore previous period
              </button>}
            </div>}
            <HistoryChart series={series} onSelect={applied && !loading ? (from, to) => applyChartPeriod(
              { from, to, accountId: account, asset, cash },
              { from: applied.from, to: applied.to },
            ) : undefined} />
            <details className="report-detail-disclosure" data-report="holdings" open={sourceOpen} onToggle={event => setSourceOpen(event.currentTarget.open)}>
              <summary>View source data</summary>
              <h3>Dated holdings</h3>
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
              No holdings in this selection.
            </p>
          )}
          <h3>Cash balances and source snapshots</h3>
          <TableControls definition={cashDefinition} view={cashView} reportOnly />
          {!report.cash.length && <p className="empty">No cash balances in this selection.</p>}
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
            </details>
          </ReportSection>
          <ReportSection id="allocation" title="Allocation and concentration" initialOpen={initiallyOpen("allocation")}>
            <AllocationReport report={report} />
          </ReportSection>
          <ReportSection id="profit-loss" title="Unrealized profit/loss" initialOpen={initiallyOpen("profit-loss")} context={money(report.unrealizedProfitLoss)}>
            <ProfitLossReport report={report} />
          </ReportSection>
          {returns && <ReportSection id="investment-return" title="Investment return" initialOpen={initiallyOpen("investment-return")} context={money(returns.total.gain)}>
            <InvestmentReturnReport report={returns} instrumentLink={instrumentLink} />
          </ReportSection>}
          {realized && <ReportSection id="realized-profit-loss" title="Realized profit/loss" initialOpen={initiallyOpen("realized-profit-loss")} context={money(realized.total.profitLoss)}>
            <RealizedReport report={realized} />
          </ReportSection>}
          <details className="report-detail-disclosure">
            <summary>How reports are calculated</summary>
            <dl className="report-methodology">
              <dt>Asset history and wealth change</dt>
              <dd>Vault In Time uses end-of-day values. It carries forward the latest recorded prices and cash snapshots, with selected later cash adjustments. Gaps indicate missing values. Wealth change includes new savings.</dd>
              <dt>Allocation and unrealized profit/loss</dt>
              <dd>Both use holdings at the end of the period. Allocation uses current exposure classifications. Percentages require known values, nonnegative balances, and a positive total. Unrealized profit/loss compares value with remaining purchase cost.</dd>
              <dt>Investment return</dt>
              <dd>Opening value uses the day before the period. Period investment gain is closing value less opening value and purchases, plus disposal proceeds and separately recorded dividends and coupons.</dd>
              <dt>Realized profit/loss</dt>
              <dd>Vault In Time subtracts weighted-average purchase cost from disposal proceeds. Broker settlements can include fees, taxes, and income. When settlement is blank, Vault In Time uses the quote less the disposal fee.</dd>
            </dl>
          </details>
        </div>
      )}
    </section>
  </>;
}
