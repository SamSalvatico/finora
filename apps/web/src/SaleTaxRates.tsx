import { useEffect, useState } from "react";
import { assetTypes, type AssetType } from "@financial-life/domain/contracts";
import { parseDecimal } from "@financial-life/domain/input";
import type { SaleTaxRateChanges, SaleTaxRates } from "@financial-life/domain/sale-tax";
import { request, write } from "./api.ts";
import { useFinancialReadOnly } from "./financial-access.tsx";

const ratesPath = "/api/sale-tax-rates";
const rateLabels: Record<AssetType, string> = { etf: "ETF", bond: "Bond", stock: "Stock", certificate: "Certificate", fund: "Fund" };

export function useSaleTaxRates(active = true, revision = 0) {
  const [rates, setRates] = useState<SaleTaxRates | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    setLoadError(false);
    request<SaleTaxRates>(ratesPath, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setRates(value);
    }, () => {
      if (!controller.signal.aborted) setLoadError(true);
    });
    return () => controller.abort();
  }, [active, revision, attempt]);
  return { rates, setRates, loadError, retry: () => setAttempt(value => value + 1) };
}

export function SaleTaxRatesSettings({ onPendingChange }: { onPendingChange: (pending: boolean) => void }) {
  const readOnly = useFinancialReadOnly();
  const { rates, setRates, loadError, retry } = useSaleTaxRates();
  const [draft, setDraft] = useState<Partial<Record<AssetType, string>>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const changed = assetTypes.filter(type => draft[type] !== undefined && draft[type] !== (rates?.[type] ?? ""));

  async function save() {
    if (readOnly || saving || !changed.length) return;
    setError("");
    setSaved(false);
    setSaving(true);
    onPendingChange(true);
    try {
      const patch: SaleTaxRateChanges = {};
      for (const type of changed) {
        const value = draft[type]!.trim();
        patch[type] = value ? parseDecimal(value) : null;
      }
      setRates(await write<SaleTaxRates>(ratesPath, patch, "PATCH"));
      setDraft({});
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
      onPendingChange(false);
    }
  }

  return <section aria-labelledby="sale-tax-rates">
    <h2 id="sale-tax-rates" tabIndex={-1}>Sale tax rates</h2>
    <p>Set a default rate for each asset type. You can override it for an individual instrument.</p>
    {loadError ? <><p role="alert">Could not load sale tax rates.</p><button type="button" onClick={retry}>Retry rates</button></>
      : rates === null ? <p className="field-help" aria-live="polite">Loading sale tax rates…</p>
      : <form onSubmit={event => { event.preventDefault(); void save(); }}>
        <div className="sale-tax-rate-fields">
          {assetTypes.map(type => <label key={type} className="field">
            {rateLabels[type]} (%)
            <input inputMode="decimal" disabled={readOnly || saving} value={draft[type] ?? rates[type] ?? ""}
              onChange={event => { setDraft({ ...draft, [type]: event.target.value }); setSaved(false); }} />
          </label>)}
        </div>
        <p className="field-help">Leave a rate blank to clear it. Enter 0 for a 0% rate.</p>
        <button type="submit" disabled={readOnly || saving || !changed.length}>{saving ? "Saving…" : "Save rates"}</button>
        {error && <p role="alert" className="error-list">{error}</p>}
        <p className="success" aria-live="polite">{saved ? "Sale tax rates saved." : ""}</p>
      </form>}
  </section>;
}
