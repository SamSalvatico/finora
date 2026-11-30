import { useFinancialReadOnly } from "./financial-access.tsx";
import { useEffect, useRef, useState } from "react";
import { Decimal } from "decimal.js";
import type { Account, Exposure } from "@financial-life/domain/contracts";
import { exposureLabels } from "@financial-life/domain/contracts";
import { planningExposures, validateContribution, validateTargets } from "@financial-life/domain/planning";
import type { ContributionPlan, PlanningConfiguration } from "@financial-life/domain/planning";
import { displayDate, parseDate, parseDecimal } from "@financial-life/domain/input";
import { isStale, staleAfterDays } from "@financial-life/domain/freshness";
import { formatNumber, money, request, write } from "./api.ts";
import "./planning.css";

const staleDays = staleAfterDays(import.meta.env.VITE_STALE_AFTER_DAYS);
const emptyTargets = () => Object.fromEntries(planningExposures.map(exposure => [exposure, "0"])) as Record<Exposure, string>;
function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
function signed(value: string | null) {
  return value === null ? "Unavailable" : `${new Decimal(value).gt(0) ? "+" : ""}${formatNumber(value)}`;
}

export function Planning({ accounts, revision, loaded, onPendingChange }: { accounts: Account[]; revision: number; loaded: boolean; onPendingChange?: (pending: boolean) => void }) {
 const readOnly=useFinancialReadOnly();
  const [configuration, setConfiguration] = useState<PlanningConfiguration | null>();
  const [accountIds, setAccountIds] = useState<string[]>([]);
  const [targets, setTargets] = useState(emptyTargets);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [date, setDate] = useState(() => displayDate(today()));
  const [contribution, setContribution] = useState("0");
  const [plan, setPlan] = useState<ContributionPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [configurationError, setConfigurationError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [planError, setPlanError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [retry, setRetry] = useState(0);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const serial = useRef(0);
  useEffect(() => {
    let live = true;
    setLoading(true);
    setConfigurationError("");
    request<PlanningConfiguration | null>("/api/planning").then(saved => {
      if (!live) return;
      setConfiguration(saved);
      setAccountIds(saved?.accountIds ?? []);
      setTargets(saved?.targets ?? emptyTargets());
      setSettingsOpen(!saved);
    }).catch(error => { if (live) setConfigurationError(error.message); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; serial.current++; };
  }, [retry]);

  async function updatePlan() {
    const sequence = ++serial.current;
    setCalculating(true);
    setPlanError("");
    setPlan(null);
    try {
      const valuationDate = parseDate(date, true);
      if (valuationDate > today()) throw new Error("The valuation date must be today or earlier.");
      const amount = validateContribution(parseDecimal(contribution));
      const result = await write<ContributionPlan>("/api/planning/simulate", { date: valuationDate, contribution: amount });
      if (sequence === serial.current) setPlan(result);
    } catch (error) { if (sequence === serial.current) setPlanError((error as Error).message); }
    finally { if (sequence === serial.current) setCalculating(false); }
  }
  useEffect(() => {
    if (configuration) void updatePlan();
    // Revalue after record or saved-target changes; typed drafts apply with Update plan.
  }, [configuration, revision]);

  async function saveTargets() {
    setSaving(true);
    onPendingChange?.(true);
    setSaveError("");
    setSavedMessage("");
    try {
      const normalized = validateTargets(Object.fromEntries(planningExposures.map(exposure => [exposure, parseDecimal(targets[exposure] || "0")])));
      if (!accountIds.length) throw new Error("Select at least one existing account before saving.");
      const saved = await write<PlanningConfiguration>("/api/planning", { accountIds, targets: normalized }, "PUT");
      setConfiguration(saved);
      setTargets(saved.targets);
      setSavedMessage("Saved targets and account scope.");
      setSettingsOpen(false);
    } catch (error) { setSaveError((error as Error).message); }
    finally { setSaving(false); onPendingChange?.(false); }
  }
  let targetTotal = "Check percentages";
  try { targetTotal = planningExposures.reduce((sum, exposure) => sum.plus(parseDecimal(targets[exposure] || "0")), new Decimal(0)).toString() + "%"; } catch { /* The saved configuration remains unchanged. */ }
  const accountName = (id: string) => accounts.find(account => account.id === id)?.name ?? `Unavailable account (${id})`;
  const unknownAccounts = accountIds.filter(id => !accounts.some(account => account.id === id));
  const openHoldings = plan?.holdings.filter(holding => !new Decimal(holding.quantity).isZero()) ?? [];
  const valuationNow = plan ? new Date(plan.date + "T12:00:00") : new Date();
  const stale = openHoldings.some(holding => holding.priceDate && isStale(holding.priceDate, staleDays, valuationNow));
  const unspecified = openHoldings.some(holding => holding.exposure === "unspecified");
  const sourceDates = [...new Set(openHoldings.flatMap(holding => holding.priceDate ? [holding.priceDate] : []))].sort();

  return <section className="planning" aria-labelledby="planning-title">
    <div className="section-heading"><div><h1 id="planning-title">Planning</h1><p>Compare your investment allocation with your targets. Simulate a contribution through new purchases.</p></div></div>
    {loading || !loaded ? <p role="status" className="loading">Loading target settings…</p> : configurationError ? <div className="error-list" role="alert"><p>{configurationError}</p><button onClick={() => setRetry(value => value + 1)}>Retry target settings</button></div> : <>
      <p data-testid="planning-scope"><strong>Saved account scope:</strong> {configuration ? configuration.accountIds.map(accountName).join(" · ") : "No accounts selected"}. Investments only; cash is excluded.</p>
      <details className="report-section" data-planning="settings" open={settingsOpen} onToggle={event => setSettingsOpen(event.currentTarget.open)}>
        <summary><h2>Targets and accounts</h2><span className="report-section-context">{configuration ? "One saved configuration · edit percentages and account selection" : "Save target percentages and select accounts to start planning."}</span></summary>
        <form className="report-section-content" onSubmit={event => { event.preventDefault(); void saveTargets(); }}>
          <fieldset disabled={saving} className="planning-settings">
            <div><h3>Account selection</h3><p className="field-help">Select every account to include. New accounts stay excluded until you select and save them.</p>
              {!accounts.length && <p className="notice planning-warning">Add an account in Accounts &amp; instruments, then return here.</p>}
              <div className="planning-accounts">{accounts.map(account => <label className="checkbox" key={account.id}><input type="checkbox" checked={accountIds.includes(account.id)} onChange={event => { setAccountIds(ids => event.target.checked ? [...ids, account.id] : ids.filter(id => id !== account.id)); setSavedMessage(""); }} />{account.name}</label>)}
              {unknownAccounts.map(id => <label className="checkbox incomplete" key={id}><input type="checkbox" checked onChange={() => setAccountIds(ids => ids.filter(value => value !== id))} />{accountName(id)} — clear this selection and review scope.</label>)}</div>
            </div>
            <div><h3>Target percentages</h3><p id="planning-target-help" className="field-help">Targets must total exactly 100%. Use up to two decimal places. Blank entries count as zero.</p>
              <div className="planning-targets">{planningExposures.map(exposure => <label className="field" key={exposure}>{exposureLabels[exposure]} target (%)<input inputMode="decimal" aria-describedby="planning-target-help" value={targets[exposure]} onChange={event => { setTargets(value => ({ ...value, [exposure]: event.target.value })); setSavedMessage(""); }} /></label>)}</div>
              <p className="planning-target-total">Draft total: <strong>{targetTotal}</strong></p>
            </div>
          </fieldset>
          {saveError && <p role="alert" className="error-list">{saveError}</p>}
          <div className="form-actions"><button type="submit" className="primary" disabled={readOnly || saving || !accounts.length}>{saving ? "Saving targets…" : "Save targets and accounts"}</button></div>
          <p className="field-help">Unsaved changes do not affect the plan. Target percentages remain under your control.</p>
        </form>
      </details>
      {savedMessage && <p className="success" role="status">{savedMessage}</p>}
      {configuration && <>
        <h2>Contribution simulation</h2>
        <p id="planning-simulation-help" className="field-help">Enter the net EUR amount available after reserving fees. The amount can come from savings or existing cash.</p>
        <form className="report-filters planning-inputs" onSubmit={event => { event.preventDefault(); void updatePlan(); }}>
          <label>Valuation date<input aria-describedby="planning-date-help" value={date} onChange={event => setDate(event.target.value)} /></label>
          <label>Contribution (EUR)<input aria-describedby="planning-simulation-help" inputMode="decimal" value={contribution} onChange={event => setContribution(event.target.value)} /></label>
          <button type="submit" className="primary" disabled={calculating || saving}>{calculating ? "Updating plan…" : "Update plan"}</button>
        </form>
        <p id="planning-date-help" className="field-help">Use DD/MM/YYYY, up to today. Current saved targets and exposure classifications apply to the selected date.</p>
        {calculating && <p role="status" className="loading">Calculating allocation from recorded holdings…</p>}
        {planError && <p role="alert" className="error-list">{planError} Correct the inputs or select Update plan to retry.</p>}
        {plan && <div data-testid="planning-result">
          <h2>Allocation at {displayDate(plan.date)}</h2>
          <p className="field-help">Saved scope: {plan.configuration?.accountIds.map(accountName).join(" · ")} · Contribution: {money(plan.contribution)}</p>
          {plan.blockers.length > 0 && <div className="notice planning-warning"><strong>Recommendations unavailable</strong><ul>{plan.blockers.map(blocker => <li key={blocker}>{blocker}</li>)}</ul></div>}
          <p className="field-help"><strong>Price source dates:</strong> {sourceDates.length ? sourceDates.map(displayDate).join(" · ") : "No recorded prices for open holdings in this selection."}</p>
          {stale && <p className="notice planning-warning">Older prices are carried forward. Source dates below use the {staleDays}-calendar-day observation cutoff at {displayDate(plan.date)}.</p>}
          {unspecified && <p className="notice planning-warning"><strong>Review Unspecified holdings</strong>. Their full values remain in the allocation. Classify them in Accounts &amp; instruments when known.</p>}
          <dl className="comparison"><div><dt>{plan.complete ? "Current investments" : "Known investment subtotal (partial)"}</dt><dd>{money(plan.complete ? plan.currentTotal : plan.knownSubtotal)}</dd></div><div><dt>Added contribution</dt><dd>{money(plan.contribution)}</dd></div><div><dt>Projected investments</dt><dd>{money(plan.projectedTotal)}</dd></div></dl>
          {plan.complete && (plan.currentTotal === "0" || plan.projectedTotal === "0") && <p className="field-help">Weights are unavailable when their investment total is zero. Targets remain visible.</p>}
          <p className="field-help">All values and proposed purchases are in EUR. Deviations are projected value minus target: positive is above target, negative is below.</p>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Allocation comparison, scroll horizontally for all columns"><table aria-label="Allocation comparison" className="planning-comparison"><thead><tr><th scope="col">Exposure</th><th scope="col" className="numeric">Current EUR</th><th scope="col" className="numeric">Current %</th><th scope="col" className="numeric">Target %</th><th scope="col" className="numeric">Proposed EUR</th><th scope="col" className="numeric">Projected %</th><th scope="col" className="numeric">Deviation EUR</th><th scope="col" className="numeric">Deviation pp</th></tr></thead><tbody>{plan.rows.map(row => <tr key={row.exposure}><th scope="row">{exposureLabels[row.exposure]}</th><td className="numeric">{formatNumber(row.currentValue)}</td><td className="numeric">{formatNumber(row.currentWeight)}</td><td className="numeric">{formatNumber(row.targetWeight)}</td><td className="numeric planning-budget">{formatNumber(row.contribution)}</td><td className="numeric">{formatNumber(row.projectedWeight)}</td><td className="numeric">{signed(row.deviationValue)}</td><td className="numeric">{signed(row.deviationPoints)}</td></tr>)}</tbody></table></div>
          <p className="field-help">Scroll horizontally to compare all columns. Percentage-point deviations (pp) can remain after purchases, including cent rounding.</p>
          <p>These are category budgets. Choose instruments and quantities separately. Enter actual trades in Transactions.</p>
          <p className="field-help">This simulation creates no transactions or cash adjustments. Projected values use recorded valuations and do not forecast market prices.</p>
          <button type="button" aria-expanded={sourcesOpen} aria-controls="planning-price-sources" onClick={() => setSourcesOpen(value => !value)}>{sourcesOpen ? "Hide price sources" : "Show price sources"}</button>
          <div id="planning-price-sources" hidden={!sourcesOpen}>
            <h3>Price sources at {displayDate(plan.date)}</h3>
            {openHoldings.length ? <div className="table-scroll"><table aria-label="Planning price sources"><thead><tr><th>Account</th><th>Instrument</th><th>Exposure</th><th>Price date</th><th className="numeric">Recorded value</th></tr></thead><tbody>{openHoldings.map(holding => <tr key={JSON.stringify([holding.accountId, holding.instrumentId])}><td>{holding.accountName}</td><td>{holding.instrumentName}</td><td>{exposureLabels[holding.exposure]}</td><td>{holding.priceDate ? <>{displayDate(holding.priceDate)} {isStale(holding.priceDate, staleDays, valuationNow) && <span className="stale-badge">Stale</span>}</> : "Missing price"}</td><td className="numeric">{money(holding.value)}</td></tr>)}</tbody></table></div> : <p className="field-help">No open investment holdings at this date in the saved scope.</p>}
          </div>
        </div>}
      </>}
    </>}
  </section>;
}
