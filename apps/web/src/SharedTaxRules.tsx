import { useEffect, useRef } from "react";
import { displayDate } from "@financial-life/domain/input";
import { sharedTaxRules } from "@financial-life/domain/sale-tax";

export function SharedTaxRules({ fromForm, onBack }: { fromForm: boolean; onBack: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return <article className="instrument-guide" aria-labelledby="shared-tax-rules-heading">
    <button className="text-button guide-link" type="button" onClick={onBack}>{fromForm ? "Back to instrument form" : "Back to Settings"}</button>
    <h1 id="shared-tax-rules-heading" ref={heading} tabIndex={-1}>{sharedTaxRules.title}</h1>
    <p>{sharedTaxRules.scope}</p>
    {sharedTaxRules.periods.map(period => <section key={period.effectiveDate}>
      <h2>Effective <time dateTime={period.effectiveDate}>{displayDate(period.effectiveDate)}</time></h2>
      {period.entries.map(entry => <div key={entry.title}>
        <h3>{entry.title}</h3>
        <p>{entry.description}</p>
      </div>)}
    </section>)}
    <h2>Manual rates</h2>
    <h3>{sharedTaxRules.manual.title}</h3>
    <p>{sharedTaxRules.manual.description}</p>
  </article>;
}
