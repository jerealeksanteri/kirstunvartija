/** Known IBAN lengths for nearby countries; others only get the generic checks. */
const IBAN_LENGTHS: Record<string, number> = { FI: 18, SE: 24, EE: 20, NO: 15, DK: 18, DE: 22 };

export function normaliseIban(raw: string): string {
  return raw.replace(/\s/g, '').toUpperCase();
}

/** "FI2112345600000785" → "FI21 1234 5600 0007 85" */
export function formatIban(raw: string): string {
  return normaliseIban(raw).replace(/(.{4})(?=.)/g, '$1 ');
}

/** Structure, country length and ISO 13616 mod-97 check. */
export function isValidIban(raw: string): boolean {
  const v = normaliseIban(raw);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(v)) return false;
  const expected = IBAN_LENGTHS[v.slice(0, 2)];
  if (expected && v.length !== expected) return false;
  const digits = (v.slice(4) + v.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let remainder = 0;
  for (const d of digits) remainder = (remainder * 10 + Number(d)) % 97;
  return remainder === 1;
}

export function normaliseBic(raw: string): string {
  return raw.replace(/\s/g, '').toUpperCase();
}

/** 8 or 11 characters: bank (4 letters), country (2 letters), location (2), optional branch (3). */
export function isValidBic(raw: string): boolean {
  return /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(normaliseBic(raw));
}
