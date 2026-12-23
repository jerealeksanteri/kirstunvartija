/** "15", "12,50", "1 250,50" (Finnish grouping and decimal comma). */
export function formatNumber(value: number): string {
  return value.toLocaleString('fi-FI', {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export function formatEuro(value: number): string {
  return `${formatNumber(value)} €`;
}

/** "2026-12-20" → "20.12.2026"; empty or malformed input → "". */
export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return '';
  return `${Number(m[3])}.${Number(m[2])}.${m[1]}`;
}

/** ISO date (YYYY-MM-DD) of `date` in local time. */
export function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** True only for a YYYY-MM-DD date that exists. */
export function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const date = new Date(`${s}T00:00:00Z`);
  // An impossible day is either invalid or rolls over into the next month.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(s);
}

/** "1 linkki", "2 linkkiä" */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** JSON.parse accepts half of a surrogate pair, but the Rust bridge refuses it, and with it the whole batch. */
export function wellFormedText(s: string): string {
  return s.replace(/\p{Surrogate}/gu, '\ufffd');
}

/** File-name-safe slug: "Pikkujoulut / Christmas" → "pikkujoulut-christmas". */
export function slugify(text: string, fallback = 'maksulinkki'): string {
  const slug = text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || fallback;
}
