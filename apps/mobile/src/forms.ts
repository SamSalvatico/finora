export type Form = Record<string,string|boolean>;
/** Listing/convention changes require a fresh, explicit provider acknowledgement. */
export function updateForm(form: Form, field: string, value: string|boolean): Form {
  return {...form,[field]:value,...(['eodhdTicker','eodhdExchange','quotation'].includes(field)&&form[field]!==value?{eodhdQuotationConfirmed:false}:{})};
}
