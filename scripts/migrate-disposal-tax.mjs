import { readFileSync, writeFileSync } from "node:fs";
import { checksum, validateBackup } from "@financial-life/data/node/backups";

const historicalStart = "0001-01-01";

function preview(raw, backup) {
  const { data } = backup;
  const overrides = new Map(data.sale_tax_instrument_overrides.map(row => [row.instrument_id, row.rate]));
  if (!overrides.size && !data.sale_tax_default_rates.length && Object.hasOwn(raw.data, "instrument_tax_settings"))
    throw new Error("This backup is already migrated or has no legacy rates.");
  const instruments = data.instruments
    .map(({ id, name, asset_type }) => ({ id, name, assetType: asset_type }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const assetTypeRates = data.sale_tax_default_rates
    .map(row => ({
      assetType: row.asset_type,
      rate: row.rate,
      instruments: instruments
        .filter(instrument => instrument.assetType === row.asset_type && !overrides.has(instrument.id))
        .map(({ id, name }) => ({ id, name })),
    }))
    .sort((a, b) => a.assetType.localeCompare(b.assetType));
  const instrumentOverrides = instruments
    .filter(instrument => overrides.has(instrument.id))
    .map(({ id, name }) => ({ instrumentId: id, instrumentName: name, rate: overrides.get(id) }));
  return {
    token: raw.checksum,
    effectiveDate: historicalStart,
    counts: Object.fromEntries(Object.entries(data).map(([table, rows]) => [table, rows.length])),
    assetTypeRates,
    instrumentOverrides,
  };
}

function apply(backup, review, choices) {
  const rates = new Map();
  for (const option of choices) {
    const [assetType, choice, extra] = option.split("=");
    if (extra !== undefined || !["carry", "default"].includes(choice)
      || rates.has(assetType) || !review.assetTypeRates.some(rate => rate.assetType === assetType))
      throw new Error(`Invalid or repeated choice "${option}". Use asset-type=carry or asset-type=default.`);
    rates.set(assetType, choice);
  }
  for (const { assetType } of review.assetTypeRates)
    if (!rates.has(assetType)) throw new Error(`Choose ${assetType}=carry or ${assetType}=default.`);

  const settings = [...backup.data.instrument_tax_settings];
  const baseline = new Map(
    settings.filter(row => row.effective_date === historicalStart).map(row => [row.instrument_id, row]),
  );
  function add(instrumentId, mode, rate) {
    const previous = baseline.get(instrumentId);
    if (previous) {
      if (previous.mode !== mode || previous.manual_rate !== rate)
        throw new Error(`Instrument ${instrumentId} already has a conflicting tax setting on ${historicalStart}.`);
      return;
    }
    settings.push({
      instrument_id: instrumentId,
      effective_date: historicalStart,
      mode,
      manual_rate: rate,
      bond_eligibility: null,
      qualifying_public_debt_share: null,
    });
  }
  for (const { instrumentId, rate } of review.instrumentOverrides) add(instrumentId, "manual", rate);
  for (const { assetType, rate, instruments } of review.assetTypeRates) {
    const carry = rates.get(assetType) === "carry";
    for (const { id } of instruments) add(id, carry ? "manual" : "default", carry ? rate : null);
  }

  const output = {
    ...backup,
    createdAt: new Date().toISOString(),
    data: {
      ...backup.data,
      sale_tax_default_rates: [],
      sale_tax_instrument_overrides: [],
      instrument_tax_settings: settings,
    },
  };
  return validateBackup({ ...output, checksum: checksum(output) });
}

try {
  const [operation, source, destination, token, ...choices] = process.argv.slice(2);
  if (!source || (operation === "preview" ? destination !== undefined : operation !== "apply" || !destination || !token))
    throw new Error("Use preview <legacy.json> or apply <legacy.json> <migrated.json> <preview-token> [asset-type=carry|default ...].");

  const raw = JSON.parse(readFileSync(source, "utf8"));
  const backup = validateBackup(raw);
  const review = preview(raw, backup);
  if (operation === "preview") {
    process.stdout.write(JSON.stringify(review, null, 2) + "\n");
  } else {
    if (review.token !== token) throw new Error("The backup changed. Create a new migration preview.");
    const result = apply(backup, review, choices);
    writeFileSync(destination, JSON.stringify(result) + "\n", { flag: "wx", mode: 0o600, flush: true });
    process.stdout.write("Wrote a validated migrated backup. The source backup is available for recovery.\n");
  }
} catch (error) {
  process.stderr.write((error instanceof Error ? error.message : String(error)) + "\n");
  process.exitCode = 1;
}
