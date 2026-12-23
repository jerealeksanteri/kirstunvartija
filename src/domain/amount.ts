export type AmountResult =
  | { readonly ok: true; readonly value: number }
  | { readonly ok: false; readonly error: string };

const FORMAT = 'Anna summa muodossa 15 tai 12,50.';

/**
 * Parses a user-typed euro amount. Accepts "15", "12,50", "12.5", "1 250,50" and a trailing "€".
 * An empty input is not an error (the user simply hasn't typed yet), so `error` is ''.
 */
export function parseAmount(raw: string): AmountResult {
  const v = raw.trim().replace(/[\s  €]/g, '').replace(',', '.');
  if (!v) return { ok: false, error: '' };
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return { ok: false, error: FORMAT };
  const value = Number(v);
  // For example a number pasted from elsewhere: the database would refuse its cents, and every change after it.
  if (!Number.isSafeInteger(Math.round(value * 100))) return { ok: false, error: FORMAT };
  if (value <= 0) return { ok: false, error: 'Summan pitää olla yli 0 €.' };
  return { ok: true, value };
}

/** Amount as MobilePay expects it in the URL: "15" or "12.50". */
export function amountParam(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}
