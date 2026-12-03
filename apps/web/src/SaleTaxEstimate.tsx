import { useEffect, useId, useState } from "react";
import { displayDate } from "@financial-life/domain/input";
import type { Transaction } from "@financial-life/domain/contracts";
import type { SaleTaxEstimate as Estimate } from "@financial-life/domain/sale-tax";
import { money, request } from "./api.ts";

export function SaleTaxEstimate({ sale, instrumentName, revision, onOpenRates }: {
  sale: Transaction;
  instrumentName?: string;
  revision: number;
  onOpenRates: () => void;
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
    <h3 id={heading} tabIndex={-1}>Estimated sale tax</h3>
    <p className="field-help">Saved sale · {instrumentName ? `${instrumentName} · ` : ""}{displayDate(sale.date)}</p>
    {error ? <>
      <p>Could not load estimated sale tax.</p>
      <button type="button" onClick={() => setAttempt(value => value + 1)}>Retry estimate</button>
    </> : !result ? <p>Loading estimate…</p> : <>
      {result.estimatedTax !== null && <p className="sale-tax-amount">{money(result.estimatedTax)}</p>}
      <dl>
        <div><dt>{result.proceedsSource === "settlement" ? "Broker settlement" : "Sale quote less fees"}</dt><dd>{money(result.netProceeds)}</dd></div>
        <div><dt>Allocated purchase cost</dt><dd>{money(result.allocatedCost)}</dd></div>
        <div><dt>Gain or loss</dt><dd>{money(result.profitLoss)}</dd></div>
        {result.rate !== null && <div><dt>{result.rateSource === "instrument" ? "Instrument override" : "Asset type default"}</dt><dd>{result.rate}%</dd></div>}
      </dl>
      {result.estimatedTax === null && <>
        <p>Set a sale tax rate to see an estimate.</p>
        <button type="button" onClick={onOpenRates}>Open sale tax rates</button>
      </>}
      {result.proceedsSource === "settlement" && <p className="field-help">The broker settlement may include withheld tax.</p>}
    </>}
  </section>;
}
