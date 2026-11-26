import type {
  Account,
  Instrument,
  EntryKind,
  EntryRow,
  RowError,
} from "./contracts.ts";
import { draftToRow, parseDate, displayDate } from "./input.ts";
export const pasteFields: Record<EntryKind, string[]> = {
  transactions: [
    "date",
    "accountId",
    "instrumentId",
    "action",
    "quantity",
    "quote",
    "fee",
    "actualTotal",
    "note",
  ],
  prices: ["date", "instrumentId", "quote"],
  cash: ["date", "accountId", "balance"],
};
export type RawPasteRow = {
  row: number;
  values: string[];
  cells: Record<string, string>;
  errors: RowError[];
};
export type ResolvedDraftRow = {
  row: number;
  draft: Record<string, string>;
  value: EntryRow | null;
  errors: RowError[];
};
export function parsePaste(kind: EntryKind, text: string): RawPasteRow[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  while (lines.length && !lines.at(-1)!.trim()) lines.pop();
  return lines.map((line, index) => {
    const values = line.split("\t");
    const fields = pasteFields[kind];
    const count = values.length;
    const valid =
      kind === "transactions" ? count >= 6 && count <= 9 : count === 3;
    return {
      row: index + 1,
      values,
      cells: Object.fromEntries(
        fields.map((field, i) => [field, values[i] ?? ""]),
      ),
      errors: valid
        ? []
        : [
            {
              row: index + 1,
              message: `Expected ${kind === "transactions" ? "6–9" : "3"} tab-separated columns; found ${count}. Correct the pasted text and preview again.`,
            },
          ],
    };
  });
}
type Context = {
  accounts: Account[];
  instruments: Instrument[];
  selectedAccountId?: string;
  selectedInstrumentId?: string;
};
export function resolvePaste(
  raw: RawPasteRow[],
  context: Context,
): { rows: ResolvedDraftRow[]; errors: RowError[] } {
  let accountId = context.selectedAccountId ?? "",
    instrumentId = context.selectedInstrumentId ?? "";
  const rows = raw.map((source) => {
    const errors = [...source.errors],
      draft = { ...source.cells };
    function resolve(field: "accountId" | "instrumentId") {
      const items =
        field === "accountId" ? context.accounts : context.instruments;
      const reference = draft[field].trim();
      const inherited = field === "accountId" ? accountId : instrumentId;
      const matches = reference
        ? items.filter(
            (item) =>
              item.id === reference ||
              item.name.toLocaleLowerCase() === reference.toLocaleLowerCase() ||
              ("isin" in item &&
                item.isin?.toLocaleLowerCase() ===
                  reference.toLocaleLowerCase()),
          )
        : items.filter((item) => item.id === inherited);
      const id = matches.length === 1 ? matches[0].id : "";
      draft[field] = id;
      if (field === "accountId") accountId = id;
      else instrumentId = id;
      if (!id)
        errors.push({
          row: source.row,
          field,
          message:
            matches.length > 1
              ? "Ambiguous " +
                (field === "accountId" ? "account" : "instrument") +
                "; select an existing match"
              : "Resolve an existing " +
                (field === "accountId" ? "account" : "instrument") +
                " explicitly",
        });
    }
    if ("accountId" in draft) resolve("accountId");
    if ("instrumentId" in draft) resolve("instrumentId");
    try {
      draft.date = displayDate(parseDate(draft.date, true));
    } catch {
      /* draftToRow supplies a field-specific calendar error. */
    }
    if (kindHasAction(draft)) {
      draft.action = draft.action.trim().toLowerCase();
      if (!["buy", "sell", "redemption"].includes(draft.action))
        errors.push({
          row: source.row,
          field: "action",
          message: "Use buy, sell or redemption",
        });
    }
    const kind: EntryKind =
      "action" in draft
        ? "transactions"
        : "balance" in draft
          ? "cash"
          : "prices";
    const parsed = draftToRow(kind, draft);
    for (const error of parsed.errors)
      if (!errors.some((e) => e.field === error.field))
        errors.push({ ...error, row: source.row });
    return {
      row: source.row,
      draft,
      value: errors.length ? null : parsed.row,
      errors,
    };
  });
  return { rows, errors: rows.flatMap((row) => row.errors) };
}
function kindHasAction(draft: Record<string, string>) {
  return "action" in draft;
}
