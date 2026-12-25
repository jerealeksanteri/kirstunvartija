import { texts } from '../texts';

export type AmountResult =
  | { readonly ok: true; readonly value: number }
  | { readonly ok: false; readonly error: string };

/**
 * Parses a user-typed euro amount. Accepts "15", "12,50", "12.5", "1 250,50" and a trailing "€".
 * An empty input is not an error (the user simply hasn't typed yet), so `error` is ''.
 * Zero is refused unless `allowZero` is set: nobody can pay a link or a debt of 0 €.
 */
export function parseAmount(raw: string, { allowZero = false }: { readonly allowZero?: boolean } = {}): AmountResult {
  const v = raw.trim().replace(/[\s  €]/g, '').replace(',', '.');
  const words = texts.links.errors;
  if (!v) return { ok: false, error: '' };
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return { ok: false, error: words.amountFormat };
  const value = Number(v);
  // For example a number pasted from elsewhere: the database would refuse its cents, and every change after it.
  if (!Number.isSafeInteger(Math.round(value * 100))) return { ok: false, error: words.amountFormat };
  if (value === 0 && !allowZero) return { ok: false, error: words.amountZero };
  return { ok: true, value };
}

/** Amount as MobilePay expects it in the URL: "15" or "12.50". */
export function amountParam(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}
