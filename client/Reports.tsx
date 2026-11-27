import { useEffect, useRef, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import type {
  Account,
  HoldingsReport,
  WealthPoint,
  PeriodComparison,
} from "../shared/contracts.ts";
import { assetTypes, exposureLabels } from "../shared/contracts.ts";
import { displayDate, parseDate } from "../shared/input.ts";
import { request, money, formatNumber } from "./api.ts";
export function Reports({
  accounts,
  revision,
}: {
  accounts: Account[];
  revision: number;
}) {
  const now = new Date(),
    current = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
  const [from, setFrom] = useState(
      `01/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`,
    ),
    [to, setTo] = useState(current),
    [account, setAccount] = useState(""),
    [asset, setAsset] = useState(""),
    [cash, setCash] = useState(true);
  const [report, setReport] = useState<HoldingsReport | null>(null),
    [series, setSeries] = useState<WealthPoint[]>([]),
    [comparison, setComparison] = useState<PeriodComparison | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  const serial = useRef(0);
  async function load(allHistory = false) {
    const sequence = ++serial.current;
    setLoading(true);
    setError("");
    try {
      const filter = new URLSearchParams({ includeCash: String(cash) });
      if (account) filter.set("accountIds", account);
      if (asset) filter.set("assetTypes", asset);
      let start: string, end: string;
      if (allHistory) {
        const history = await request<{ from: string | null; to: string | null }>(
          "/api/reports/history?" + filter,
        );
        if (sequence !== serial.current) return;
        if (!history.from || !history.to)
          throw new Error("No recorded history matches these filters.");
        start = history.from;
        const today = parseDate(current);
        end = history.to > today ? history.to : today;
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
      const [r, s, c] = await Promise.all([
        request<HoldingsReport>("/api/reports/holdings?" + held),
        request<WealthPoint[]>("/api/reports/wealth?" + range),
        request<PeriodComparison>("/api/reports/comparison?" + range),
      ]);
      if (sequence === serial.current) {
        setReport(r);
        setSeries(s);
        setComparison(c);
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
  const chart = series.map((point) => ({
    ...point,
    chartValue: point.total === null ? null : Number(point.total),
  }));
  const sourceDates = report ? [
    ...report.holdings.map(h => h.priceDate),
    ...report.cash.map(c => c.sourceDate),
  ].filter((date): date is string => !!date).sort() : [];
  return (
    <section>
      <h1>Reports</h1>
      <p>
        Holdings are valued at the To date. The chart shows recorded financial
        assets across the selected range.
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
          <input aria-describedby="report-date-help" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field-date">
          To date
          <input aria-describedby="report-date-help" value={to} onChange={(e) => setTo(e.target.value)} />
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
        <button type="button" disabled={loading} onClick={() => void load(true)}>
          All recorded history
        </button>
        <button className="primary" disabled={loading}>
          Update reports
        </button>
      </form>
      <p id="report-date-help" className="field-help">Enter dates as DD/MM/YYYY. Update reports to apply the selected filters.</p>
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
          <div className="observation-context">
            <p><strong>Observation dates:</strong> {sourceDates.length
              ? `${displayDate(sourceDates[0])}${sourceDates[0] !== sourceDates.at(-1) ? ` – ${displayDate(sourceDates.at(-1)!)}` : ""}`
              : "No price or cash observations in this selection."}</p>
            <p className="field-help">Completeness means the required recorded values are available. It does not measure observation age. Source dates appear in the tables below.</p>
          </div>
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
          <div className="table-scroll">
            <table aria-label="Dated holdings">
              <thead>
                <tr>
                  <th>Account / instrument</th>
                  <th>Quantity / nominal</th>
                  <th>Average cost</th>
                  <th>Purchase cost</th>
                  <th>Recorded value</th>
                  <th>Unrealized P/L</th>
                  <th>Price date</th>
                </tr>
              </thead>
              <tbody>
                {report.holdings.map((h) => (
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
          {report.cash.length > 0 && (
            <>
              <h3>Independent cash snapshots</h3>
              <div className="table-scroll">
                <table aria-label="Cash valuations">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th>Balance</th>
                      <th>Snapshot date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.cash.map((c) => (
                      <tr key={c.accountId}>
                        <td>{c.accountName}</td>
                        <td className="numeric">{money(c.value)}</td>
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
          <h2>Financial assets over time</h2>
          <p>
            End-of-day step values. Gaps mean an included value is unknown; old
            observations remain visible below.
          </p>
          <p>Balances carry forward from the latest recorded snapshot.</p>
          <div
            className="chart"
            role="img"
            aria-label="Financial assets over time, with gaps for incomplete valuations"
          >
            <ResponsiveContainer width="100%" height={280} minWidth={0}>
              <LineChart
                data={chart}
                margin={{ top: 12, right: 24, left: 16, bottom: 8 }}
              >
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="date"
                  tickFormatter={displayDate}
                  minTickGap={70}
                />
                <YAxis width={90} tickFormatter={formatNumber} />
                <Tooltip
                  content={({ active, label }) => {
                    const p = chart.find((p) => p.date === label);
                    return active && p ? (
                      <div className="chart-tooltip">
                        <strong>{displayDate(p.date)}</strong>
                        <p>
                          {p.complete ? money(p.total) : "Incomplete valuation"}
                        </p>
                        {p.sources.map((s) => (
                          <small key={s.component}>
                            {s.component}:{" "}
                            {s.date ? displayDate(s.date) : "Missing"}
                          </small>
                        ))}
                      </div>
                    ) : null;
                  }}
                />
                <Line
                  type="stepAfter"
                  dataKey="chartValue"
                  name="Financial assets (EUR)"
                  stroke="var(--accent)"
                  strokeWidth={2}
                  dot={false}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <details open={series.length <= 31}>
            <summary>Underlying observations · {series.length} dates</summary>
            <div className="table-scroll date-table">
              <table aria-label="Wealth observations">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Investments</th>
                    <th>Cash</th>
                    <th>Combined valuation</th>
                    <th>Source observations</th>
                  </tr>
                </thead>
                <tbody>
                  {series.map((point) => (
                    <tr key={point.date}>
                      <td>{displayDate(point.date)}</td>
                      <td>{money(point.investmentValue)}</td>
                      <td>{money(point.cashValue)}</td>
                      <td>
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
          {comparison && (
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
                <p className="notice">
                  {comparison.reason}.{" "}
                  {comparison.absoluteChange === null
                    ? "Full wealth change is unavailable."
                    : "Percentage change is unavailable."}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
