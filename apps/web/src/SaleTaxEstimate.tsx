import { useEffect, useId, useState } from "react";
import { displayDate } from "@financial-life/domain/input";
import type { Transaction } from "@financial-life/domain/contracts";
import type { SaleTaxEstimate as Estimate } from "@financial-life/domain/sale-tax";
import { money, request } from "./api.ts";

export function SaleTaxEstimate({ sale, instrumentName, revision, onOpenTaxResidence }: {
  sale: Transaction;
  instrumentName?: string;
  revision: number;
  onOpenTaxResidence: () => void;
}) {
  const heading = useId();
  const [result, setResult] = useState<Estimate | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    setResult(null);
    request<Estimate>(`/api/transactions/${encodeURIComponent(sale.id)}/sale-tax-estimate`, { signal: controller.signal }).then(estimate => {
      if (!controller.signal.aborted) setResult(estimate);
    }, () => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [sale.id, revision, attempt]);

  return <section aria-labelledby={heading} className="sale-tax-estimate" aria-live="polite" aria-busy={!result && !error}>
    <h3 id={heading} tabIndex={-1}>Estimated disposal tax</h3>
    <p className="field-help">Saved {sale.action === "redemption" ? "redemption" : "sale"} · {instrumentName ? `${instrumentName} · ` : ""}{displayDate(sale.date)}</p>
    {error ? <>
      <p>Could not load estimated disposal tax.</p>
      <button type="button" onClick={() => setAttempt(value => value + 1)}>Retry estimate</button>
    </> : !result ? <p>Loading estimate…</p> : <>
      {result.estimatedTax !== null && <p className="sale-tax-amount">{money(result.estimatedTax)}</p>}
      <dl>
        <div><dt>Proceeds before withholding and fees{result.proceedsSource === "quote" ? " from quote" : ""}</dt><dd>{money(result.grossProceeds)}</dd></div>
        {result.actualSettlement !== null && <div><dt>Actual settlement</dt><dd>{money(result.actualSettlement)}</dd></div>}
        <div><dt>Allocated purchase cost</dt><dd>{money(result.allocatedCost)}</dd></div>
        <div><dt>Recorded gain or loss</dt><dd>{money(result.profitLoss)}</dd></div>
        {result.taxableGain !== null && <div><dt>Taxable gain estimate</dt><dd>{money(result.taxableGain)}</dd></div>}
        {result.rate !== null && <div><dt>{result.rateSource === "instrument" ? "Manual rate" : "Shared tax rate"}</dt><dd>{result.rate}%</dd></div>}
      </dl>
      {result.estimatedTax === null && <>
        <p><strong>Estimate unavailable.</strong> {result.missingInput}</p>
        {result.missingInput?.includes("tax residence") && <button type="button" onClick={onOpenTaxResidence}>Open tax residence</button>}
      </>}
      {result.taxableGain !== null && result.feeTreatment === "exclude" && <p className="field-help">This tax rule excludes trading fees from taxable gain.</p>}
    </>}
  </section>;
}
