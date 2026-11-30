import { parse } from "csv-parse/sync";
import { importFormats, MAX_IMPORT_ROWS } from "@financial-life/domain/imports";
import type { ImportSource } from "@financial-life/domain/imports";
import type { RowError } from "@financial-life/domain/contracts";
import { parseDate, parseDecimal } from "@financial-life/domain/input";
export type ParsedImportRow = { row: number; values: Record<string, string> };
export type ParsedImport = { rows: ParsedImportRow[]; errors: RowError[] };
export function parseImportCsv(source: ImportSource): ParsedImport {
 const errors: RowError[] = [], rows: ParsedImportRow[] = [];
 let records: string[][];
 try { records = parse(source.csv, { columns: false, bom: true, cast: false, trim: false, skip_empty_lines: true, relax_column_count: true }); }
 catch (e) { return { rows, errors: [{ message: `Invalid CSV: ${(e as Error).message}` }] }; }
 records = records.filter(r => r.some(v => v.trim() !== ""));
 const headers = records.shift() ?? [], columns = importFormats[source.kind].columns;
 for (const header of headers) if (!columns.some(c => c.header === header) || headers.filter(h => h === header).length > 1) errors.push({ field: header, message: "Unknown or duplicate header" });
 for (const col of columns) if (col.required && !headers.includes(col.header)) errors.push({ field: col.header, message: "Required header missing" });
 if (!records.length) errors.push({ message: "The file must contain data rows" });
 if (records.length > MAX_IMPORT_ROWS) errors.push({ message: `At most ${MAX_IMPORT_ROWS} data rows are allowed` });
 if (errors.length) return { rows, errors };
 records.forEach((record, index) => {
  const row = index + 1, values: Record<string, string> = {};
  if (record.length !== headers.length) {
   errors.push({ row, message: "Incorrect number of fields" });
   headers.forEach((header, i) => { values[header] = record[i] ?? ""; });
   record.slice(headers.length).forEach((value, i) => { values[`Extra field ${i + 1}`] = value; });
   rows.push({ row, values }); return;
  }
  for (let i = 0; i < headers.length; i++) {
   const col = columns.find(c => c.header === headers[i])!, raw = record[i];
   let value = col.header === "note" ? raw : raw.trim();
   if (col.header === "isin" || col.type === "currency") value = value.toUpperCase();
   values[col.header] = value;
   try {
    if (value.length > (col.maxLength ?? 1000)) throw new Error("Value is too long");
    if (!value.trim()) { if (col.required) throw new Error("Required value is blank"); continue; }
    if (col.type === "date") { if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Use YYYY-MM-DD"); parseDate(value, true); }
    if (col.type === "decimal") { if (!/^-?\d+(?:\.\d+)?$/.test(value)) throw new Error("Use dot decimals without grouping"); parseDecimal(value); }
    if (col.type === "enum" && !col.values?.includes(value)) throw new Error(`Use ${col.values?.join(", ")}`);
    if (col.type === "currency" && value !== "EUR") throw new Error("Only EUR is supported");
   } catch (e) { errors.push({ row, field: col.header, message: (e as Error).message }); }
  }
  rows.push({ row, values });
 });
 return { rows, errors };
}
