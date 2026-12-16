/**
 * Finnish national bank reference numbers (viitenumero), as accounting software (e.g. Kitsas) issues them
 * for vakioviitteet: an increasing running number followed by a 7-3-1 check digit,
 * e.g. 1821, 1834, 1847. 4–20 digits in total; spaces are ignored.
 */

/** Removes grouping spaces: "18 34" → "1834". */
export function normaliseReference(raw: string): string {
  return raw.replace(/\s/g, '');
}

/** 7-3-1 check digit for the digits before it ("183" → 4). */
export function checkDigit(body: string): number {
  const weights = [7, 3, 1];
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    sum += Number(body[body.length - 1 - i]) * weights[i % 3]!;
  }
  return (10 - (sum % 10)) % 10;
}

export function isReference(raw: string): boolean {
  const v = normaliseReference(raw);
  return /^\d{4,20}$/.test(v) && checkDigit(v.slice(0, -1)) === Number(v.slice(-1));
}

export type ReferenceCheck =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly error: string };

/**
 * Validates an optional vakioviite. Empty is allowed (no reference).
 * A wrong check digit usually means a typo, so the error suggests the
 * reference with the same running number and the correct check digit.
 */
export function checkReference(raw: string): ReferenceCheck {
  const v = normaliseReference(raw);
  if (!v) return { ok: true, value: '' };
  if (!/^\d+$/.test(v)) return { ok: false, error: 'Vakioviite on numero, esim. 1834.' };
  if (v.length < 4 || v.length > 20) return { ok: false, error: 'Viitenumerossa on 4–20 numeroa.' };
  if (!isReference(v)) {
    const body = v.slice(0, -1);
    return {
      ok: false,
      error: `Tarkistenumero ei täsmää – tarkista viite kirjanpidosta. Tarkoititko ${body}${checkDigit(body)}?`,
    };
  }
  return { ok: true, value: v };
}
