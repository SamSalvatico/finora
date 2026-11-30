import type { ApiFailure, RowError } from "@financial-life/domain/contracts";
import { Decimal } from "decimal.js";
export class RequestError extends Error {
  errors: RowError[];
  code: string;
  constructor(failure: ApiFailure) {
    super(failure.errors.map((e) => e.message).join("; "));
    this.errors = failure.errors;
    this.code = failure.code;
  }
}
let generation:string|null=null;
export const setDatasetGeneration=(value:string)=>{generation=value;};
export function announceDatasetReplacement(value:string){
  if(typeof window==='undefined')return;
  try{localStorage.setItem('financial-life-dataset-generation',value);}catch{/* Storage can be unavailable; response and focus checks still protect writes. */}
  window.dispatchEvent(new CustomEvent('dataset-replaced',{detail:value}));
}
function replaced(){return new RequestError({code:'dataset_replaced',errors:[{message:'The dataset was replaced. Start a new form or preview using the restored data.'}]});}
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const expectedGeneration=generation;
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(expectedGeneration ? { "x-dataset-generation":expectedGeneration } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new RequestError({
      code: "network",
      errors: [
        {
          message:
            "Could not reach the local server. Your draft is intact; try again.",
        },
      ],
    });
  }
  const observed=response.headers.get('x-dataset-generation');
  if(expectedGeneration!==generation)throw replaced();
  if(observed&&generation&&observed!==generation){
    announceDatasetReplacement(observed);
    if(!path.startsWith('/api/backups/restore')&&!path.startsWith('/api/sync/'))throw replaced();
  }else if(observed&&!generation)generation=observed;
  if (!response.ok) {
    let failure: ApiFailure;
    try {
      failure = await response.json();
    } catch {
      failure = {
        code: "server",
        errors: [
          { message: "The request failed. Your draft is intact; try again." },
        ],
      };
    }
    throw new RequestError(failure);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
export const write = <T>(path: string, body: unknown, method = "POST") =>
  request<T>(path, { method, body: JSON.stringify(body) });
export function formatNumber(value: string | number | null | undefined) {
  return value == null ? "Unavailable" : new Decimal(value).toFixed(2, Decimal.ROUND_HALF_UP);
}
export function displayField(field: string, value: string | boolean | null | undefined) {
  if (typeof value === "boolean") return String(value);
  return value && ["quantity", "quote", "fee", "actualTotal", "actual_total", "balance", "amount"].includes(field) && /^-?\d+(?:\.\d+)?$/.test(value)
    ? formatNumber(value)
    : value;
}
export function money(value: string | null | undefined) {
  return value == null
    ? "Unavailable"
    : formatNumber(value) + " EUR";
}
