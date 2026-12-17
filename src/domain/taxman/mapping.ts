/** Maps the columns of a Forms registration export to roles, with suggestions and templates. */
import type { TaxEvent } from './events';
import type { MappingTemplate, Role } from './settings';
import type { Sheet } from './xlsx';

export interface FormMapping {
  /** header → role */
  readonly roles: Readonly<Record<string, Role>>;
  /** price header → value → cents (null or missing = no amount: the expected sum stays unknown, never 0 €) */
  readonly prices: Readonly<Record<string, Readonly<Record<string, number | null>>>>;
  /**
   * The treasurer has confirmed the price amounts ("Vahvista summat") or typed one. Suggested amounts are only
   * suggestions: a multi-price event is not checked before this is true.
   */
  readonly pricesConfirmed: boolean;
}

export interface ColumnPreview {
  readonly header: string;
  readonly examples: readonly string[];
  readonly login: boolean;
}

export const fold = (s: string): string => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();

const TIME_PARTS = ['aloitusaika', 'start time', 'valmistumisaika', 'completion time', 'viimeksi muokattu', 'last modified'];
const NAME_PARTS = ['nimi', 'name', 'etunime', 'first', 'sukunime', 'last', 'surname'];
const EMAIL_PARTS = ['sahkoposti', 'email', 'e-mail'];

const isId = (f: string) => f === 'id' || f === 'tunnus';
const isTime = (f: string) => TIME_PARTS.some((p) => f.includes(p));
const isName = (f: string) => NAME_PARTS.some((p) => f.includes(p));
const isEmail = (f: string) => EMAIL_PARTS.some((p) => f.includes(p));

/** Login columns: exactly e-mail / name, preceded only by system columns. */
function loginColumns(header: readonly string[]): { email: number; name: number } {
  let email = -1;
  let name = -1;
  for (let i = 0; i < header.length; i++) {
    const f = fold(header[i]!);
    if (email < 0 && (f === 'sahkoposti' || f === 'email')) email = i;
    else if (name < 0 && (f === 'nimi' || f === 'name')) name = i;
    else if (!isId(f) && !isTime(f)) break;
  }
  return { email, name };
}

export function previewColumns(sheet: Sheet): ColumnPreview[] {
  const login = loginColumns(sheet.header);
  return sheet.header.map((header, i) => ({
    header,
    examples: sheet.rows.map((r) => r[i] ?? '').filter((v) => v.trim() !== '').slice(0, 3),
    login: i === login.email || i === login.name,
  }));
}

/** Cents of the first number followed by €/e/eur, else of a value that is only a number. */
function parseEuros(value: string): number | null {
  const toCents = (m: RegExpMatchArray) => Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || '0');
  const matches = [...value.matchAll(/(\d+)(?:[.,](\d{1,2}))?\s*(€|e\b|eur\b)?/gi)];
  const withUnit = matches.find((m) => m[3]);
  if (withUnit) return toCents(withUnit);
  const only = matches[0];
  return only && value.trim() === only[0].trim() ? toCents(only) : null;
}

/**
 * A suggested amount for each answer: only a euro amount in the answer that is one of the event's prices (prices are
 * above 0, so 0 € is never suggested). A blank answer gets no amount.
 */
export function suggestPrices(values: readonly string[], pricesCents: readonly number[]): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const v of values) {
    if (v in out) continue;
    const cents = v.trim() === '' ? null : parseEuros(v);
    out[v] = cents !== null && cents > 0 && pricesCents.includes(cents) ? cents : null;
  }
  return out;
}

/** At most this many different non-empty answers for a column to be suggested as a price column. */
const MAX_PRICE_OPTIONS = 12;

function distinct(sheet: Sheet, col: number): string[] {
  return [...new Set(sheet.rows.map((r) => r[col] ?? ''))];
}

function pricesFor(sheet: Sheet, roles: Record<string, Role>, event: TaxEvent): Record<string, Record<string, number | null>> {
  const prices: Record<string, Record<string, number | null>> = {};
  sheet.header.forEach((h, i) => {
    if (roles[h] === 'price') prices[h] = suggestPrices(distinct(sheet, i), event.pricesCents);
  });
  return prices;
}

function anonymousNote(sheet: Sheet): string | null {
  const login = loginColumns(sheet.header);
  let anonymous = login.email < 0 || login.name < 0;
  if (!anonymous) {
    const emails = sheet.rows.map((r) => fold(r[login.email] ?? ''));
    anonymous = emails.length > 0 && emails.filter((e) => e === 'anonymous').length > emails.length / 2;
  }
  return anonymous
    ? 'Lomake ei vaadi kirjautumista – nimet otetaan lomakkeen kentistä, eikä sähköpostia ole kaikilla.'
    : null;
}

export function suggestMapping(
  sheet: Sheet,
  event: TaxEvent,
  templates: readonly MappingTemplate[],
): { mapping: FormMapping; templateName: string | null; notes: string[] } {
  const notes: string[] = [];
  const anon = anonymousNote(sheet);
  const headers = new Set(sheet.header);

  let best: MappingTemplate | null = null;
  for (const t of templates) {
    const keys = Object.keys(t.roles);
    if (keys.length === 0 || !keys.every((k) => headers.has(k))) continue;
    if (!best || keys.length > Object.keys(best.roles).length) best = t;
  }
  if (best) {
    const roles: Record<string, Role> = {};
    for (const h of sheet.header) roles[h] = best.roles[h] ?? 'ignore';
    notes.push(`Käytetään pohjaa "${best.name}".`);
    if (anon) notes.push(anon);
    return { mapping: { roles, prices: pricesFor(sheet, roles, event), pricesConfirmed: false }, templateName: best.name, notes };
  }

  const login = loginColumns(sheet.header);
  const roles: Record<string, Role> = {};
  sheet.header.forEach((h, i) => {
    const f = fold(h);
    let role: Role = 'ignore';
    if (i === login.email) role = 'email';
    else if (i === login.name) role = 'name1';
    else if (isId(f)) role = 'id';
    else if (isTime(f)) role = 'ignore';
    else if (isEmail(f)) role = 'email';
    else if (isName(f)) role = 'name2';
    roles[h] = role;
  });

  if (event.pricesCents.length >= 2) {
    sheet.header.forEach((h, i) => {
      if (roles[h] !== 'ignore' || isTime(fold(h))) return;
      // A price column has a few answer options; one with many different answers (names, free text) is never suggested.
      if (distinct(sheet, i).filter((v) => v.trim() !== '').length > MAX_PRICE_OPTIONS) return;
      const hit = sheet.rows.some((r) => {
        const v = r[i] ?? '';
        if (v.trim() === '') return false;
        const c = parseEuros(v);
        return c !== null && event.pricesCents.includes(c);
      });
      if (hit) roles[h] = 'price';
    });
  }

  if (anon) notes.push(anon);
  return { mapping: { roles, prices: pricesFor(sheet, roles, event), pricesConfirmed: false }, templateName: null, notes };
}

/**
 * A stored mapping completed for the current file: stored roles, prices and confirmation stay, and headers the stored
 * mapping has no role for get the suggested role (and, for a price column, the suggested prices). A new price column
 * brings suggested amounts, so it takes the confirmation away.
 */
export function completeMapping(stored: FormMapping, suggested: FormMapping, header: readonly string[]): FormMapping {
  const fresh = header.filter((h) => !Object.hasOwn(stored.roles, h));
  if (fresh.length === 0) return stored;
  const roles: Record<string, Role> = { ...stored.roles };
  const prices: Record<string, Readonly<Record<string, number | null>>> = { ...stored.prices };
  let pricesConfirmed = stored.pricesConfirmed;
  for (const h of fresh) {
    roles[h] = suggested.roles[h] ?? 'ignore';
    if (roles[h] !== 'price') continue;
    pricesConfirmed = false;
    const p = suggested.prices[h];
    if (p) prices[h] = p;
  }
  return { roles, prices, pricesConfirmed };
}

/** Headers and roles only, never prices or values. */
export function templateFrom(name: string, mapping: FormMapping): MappingTemplate {
  const roles: Record<string, Role> = {};
  for (const [h, r] of Object.entries(mapping.roles)) if (r !== 'ignore') roles[h] = r;
  return { name, roles };
}
