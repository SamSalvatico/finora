import type { AssetType } from "@financial-life/domain/contracts";
import { displayDate, parseDate, parseDecimal } from "@financial-life/domain/input";
import type { InstrumentTaxSetting } from "@financial-life/domain/sale-tax";
import { DateInput } from "./DateInput.tsx";

type TaxDraft = {
  date: string;
  mode: InstrumentTaxSetting["mode"];
  rate: string;
  bondEligibility: InstrumentTaxSetting["bondEligibility"];
  share: string;
};

export function taxDraft(effectiveDate: string, setting?: InstrumentTaxSetting): TaxDraft {
  return {
    date: displayDate(effectiveDate),
    mode: setting?.mode ?? "default",
    rate: setting?.manualRate ?? "",
    bondEligibility: setting?.bondEligibility ?? null,
    share: setting?.qualifyingPublicDebtShare ?? "",
  };
}

export function taxSetting(draft: TaxDraft, assetType: AssetType): InstrumentTaxSetting {
  const manual = draft.mode === "manual";
  return {
    effectiveDate: parseDate(draft.date, true),
    mode: draft.mode,
    manualRate: manual && draft.rate.trim() ? parseDecimal(draft.rate) : null,
    bondEligibility: !manual && assetType === "bond" ? draft.bondEligibility : null,
    qualifyingPublicDebtShare: !manual && (assetType === "etf" || assetType === "fund") && draft.share.trim() ? parseDecimal(draft.share) : null,
  };
}

export function InstrumentTaxFields({ assetType, draft, history, onChange, onOpenTaxRules }: {
  assetType: AssetType;
  draft: TaxDraft;
  history: readonly InstrumentTaxSetting[];
  onChange: (draft: TaxDraft) => void;
  onOpenTaxRules: () => void;
}) {
  const manual = draft.mode === "manual";
  return <fieldset className="form-group">
    <legend>Disposal tax</legend>
    <p className="field-help">Vault In Time uses this setting to estimate tax on gains when you sell an instrument or it is redeemed. Record dividends and coupons separately as net income.</p>
    <div><button id="instrument-shared-tax-rules-link" className="text-button guide-link" type="button" onClick={onOpenTaxRules}>Shared tax rules</button></div>
    <label>Disposal tax treatment
      <select value={draft.mode} onChange={event => onChange({ ...draft, mode: event.target.value as TaxDraft["mode"] })}>
        <option value="default">Use shared tax defaults</option>
        <option value="manual">Set tax manually</option>
      </select>
    </label>
    {!manual && ["certificate", "etc", "etn"].includes(assetType) && <p className="field-help">
      This asset type needs a manual rate to estimate disposal tax.
    </p>}
    {manual && <>
      <label>Manual tax rate (%)
        <input inputMode="decimal" aria-describedby="manual-rate-help" value={draft.rate} onChange={event => onChange({ ...draft, rate: event.target.value })} />
      </label>
      <p className="field-help" id="manual-rate-help">Enter a rate from 0% through 100%. Leave it blank if you do not know the rate.</p>
    </>}
    {!manual && assetType === "bond" && <label>Bond tax eligibility
      <select value={draft.bondEligibility ?? ""} onChange={event => onChange({ ...draft, bondEligibility: (event.target.value || null) as TaxDraft["bondEligibility"] })}>
        <option value="">Unknown</option>
        <option value="qualifying">Qualifying public debt</option>
        <option value="standard">Standard bond rate</option>
      </select>
    </label>}
    {!manual && (assetType === "etf" || assetType === "fund") && <>
      <label>Qualifying public-debt share (%)
        <input inputMode="decimal" aria-describedby="public-debt-share-help" value={draft.share} onChange={event => onChange({ ...draft, share: event.target.value })} />
      </label>
      <p className="field-help" id="public-debt-share-help">Enter a share only if this fund qualifies for the Italian default fund rule. Use the share reported for this period. Enter 0 for a reported zero share or leave it blank if it is unknown.</p>
    </>}
    <label>Effective date
      <DateInput label="Effective date" value={draft.date} onChange={date => onChange({ ...draft, date })} allowISO aria-describedby="tax-effective-date-help" />
    </label>
    <p className="field-help" id="tax-effective-date-help">Choose the first date this tax treatment applies.</p>
    {history.length > 0 && <details>
      <summary>Tax treatment history</summary>
      <ul className="tax-history">{[...history].reverse().map(setting => <li key={setting.effectiveDate}>
        <button className="text-button" type="button" onClick={() => onChange(taxDraft(setting.effectiveDate, setting))}>
          Edit {displayDate(setting.effectiveDate)}
        </button>
        <span>{setting.mode === "default" ? "Shared tax defaults" : setting.manualRate === null ? "Manual rate missing" : `Manual rate ${setting.manualRate}%`}</span>
        {setting.qualifyingPublicDebtShare !== null && <span>{setting.qualifyingPublicDebtShare}% qualifying public debt</span>}
        {setting.bondEligibility && <span>{setting.bondEligibility === "qualifying" ? "Qualifying public debt" : "Standard bond rate"}</span>}
      </li>)}</ul>
    </details>}
  </fieldset>;
}
