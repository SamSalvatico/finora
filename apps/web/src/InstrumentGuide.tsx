import { useEffect, useRef } from "react";
import { instrumentGuide } from "@financial-life/domain/instrument-guide";

export function InstrumentGuide({ fromForm, onBack }: { fromForm: boolean; onBack: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return <article className="instrument-guide" aria-labelledby="instrument-guide-heading">
    <button className="text-button guide-link" type="button" onClick={onBack}>{fromForm ? "Back to instrument form" : "Back to Settings"}</button>
    <h1 id="instrument-guide-heading" ref={heading} tabIndex={-1}>Instrument guide</h1>
    <p>{instrumentGuide.introduction}</p>
    {instrumentGuide.sections.map(({ title, description, example }) => <section key={title}>
      <h2>{title}</h2>
      <p>{description}</p>
      <p>{example.text} <a href={example.url} target="_blank" rel="noreferrer">{example.label}</a></p>
    </section>)}
    <section>
      <h2>Choosing an exposure</h2>
      <ul>{instrumentGuide.exposures.map(({ text, source }) => <li key={text}>
        {text} {source && <a href={source.url} target="_blank" rel="noreferrer">{source.label}</a>}
      </li>)}</ul>
    </section>
  </article>;
}
