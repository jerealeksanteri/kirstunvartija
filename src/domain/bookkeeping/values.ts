/** Parsing and formatting of amounts (integer cents) and dates in the bookkeeping files. */

const AMOUNT = /^([+-]?)(\d{1,3}(?:[  ]\d{3})+|\d+)(?:[.,](\d{1,2}))?$/;

/** '+0,9' → 90, '-12,50' → -1250, '17.00' → 1700, '-133.60' → -13360, '1 234,50' → 123450; anything else → null. */
export function parseCents(raw: string): number | null {
  const m = AMOUNT.exec(raw.trim());
  if (!m) return null;
  const euros = Number(m[2]!.replace(/[  ]/g, ''));
  const cents = Number((m[3] ?? '').padEnd(2, '0'));
  const total = euros * 100 + cents;
  if (!Number.isSafeInteger(total)) return null;
  return m[1] === '-' ? -total : total;
}

function validIso(year: number, month: number, day: number): string | null {
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  const pad = (n: number, len: number) => String(n).padStart(len, '0');
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

/** '01.10.2026' → '2026-10-01'; '2026-01-08' and '2026-01-08 16:40:38' → '2026-01-08'; else null. */
export function parseDate(raw: string): string | null {
  const s = raw.trim();
  const fi = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s);
  if (fi) return validIso(Number(fi[3]), Number(fi[2]), Number(fi[1]));
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?: \d{2}:\d{2}:\d{2})?$/.exec(s);
  if (iso) return validIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  return null;
}

/** Absolute cents as '1234,50' (no grouping), plus the integer part for grouping. */
function split(cents: number): { euros: string; fraction: string } {
  const abs = Math.abs(cents);
  return { euros: String(Math.floor(abs / 100)), fraction: String(abs % 100).padStart(2, '0') };
}

/** 123450 → '1 234,50' (no-break space grouping, as formatNumber); -240 → '−2,40'. */
export function formatCents(cents: number): string {
  const { euros, fraction } = split(cents);
  const grouped = euros.replace(/\B(?=(\d{3})+$)/g, ' ');
  return `${cents < 0 ? '−' : ''}${grouped},${fraction}`;
}

/** 123450 → '1234,50'; -240 → '-2,40'. For pasting into Kitsas. */
export function centsForClipboard(cents: number): string {
  const { euros, fraction } = split(cents);
  return `${cents < 0 ? '-' : ''}${euros},${fraction}`;
}
