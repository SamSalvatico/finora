/** Compare ISO calendar dates in UTC so local daylight-saving changes cannot affect spacing. */
export function isAutomaticPriceDateAllowed(requestedDate: string, lastSuccessfulPriceDate: string | null, minimumGapDays: number): boolean {
  if (lastSuccessfulPriceDate === null) return true;
  const day = 24 * 60 * 60 * 1000;
  return Math.abs(Date.parse(`${requestedDate}T00:00:00Z`) - Date.parse(`${lastSuccessfulPriceDate}T00:00:00Z`)) / day >= minimumGapDays;
}
