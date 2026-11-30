export type IncomeInput = { date: string; accountId: string; instrumentId: string; paymentType: 'dividend' | 'coupon'; amount: string; note?: string };
export type Income = IncomeInput & { id: string };
export const incomeReminder = 'Record only separately paid income. Do not add a payment already included in a trade settlement. Income records do not change broker cash.';
