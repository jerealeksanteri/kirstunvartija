/** Turns a Forms registration export into registrants, guided by a column mapping. */
import { readCsv } from '../bookkeeping/csv';
import { formatCents } from '../bookkeeping/values';
import type { TaxEvent } from './events';
import { fold, type FormMapping } from './mapping';
import { nameWords } from './names';
import { isZip, readXlsx, type Sheet } from './xlsx';

const UNREADABLE = 'Ilmoittautumistiedostoa ei voitu lukea. Tallenna se Excel-muodossa (.xlsx) tai CSV:nä.';

export function readRegistrationTable(
  fileName: string,
  bytes: Uint8Array,
): { ok: true; sheet: Sheet } | { ok: false; error: string } {
  const fail = { ok: false as const, error: UNREADABLE };
  try {
    if (isZip(bytes)) {
      const sheet = readXlsx(bytes);
      return sheet.header.every((h) => h === '') ? fail : { ok: true, sheet };
    }
    // Not a zip: only a file named .csv is read as CSV (an old .xls, a PDF or anything else is refused).
    if (!/\.csv$/i.test(fileName.trim())) return fail;
    const table = readCsv(bytes);
    if (table.header.every((h) => h === '')) return fail;
    const seen = new Map<string, number>();
    const header = table.header.map((h) => {
      const n = (seen.get(h) ?? 0) + 1;
      seen.set(h, n);
      return n === 1 ? h : `${h} (${n})`;
    });
    const rows = table.records
      .map((r) => header.map((_, i) => r.fields[i] ?? ''))
      .filter((r) => r.some((c) => c.trim() !== ''));
    return { ok: true, sheet: { header, rows } };
  } catch {
    return fail;
  }
}

export interface Registrant {
  readonly id: string;
  /** 2-based spreadsheet row */
  readonly row: number;
  readonly displayName: string;
  /** '' when none */
  readonly email: string;
  readonly nameSources: readonly (readonly string[])[];
  readonly payerSources: readonly (readonly string[])[];
  readonly expectedCents: number | null;
}

const NOT_READY = 'Valitse sarakkeille roolit, niin maksut tarkistetaan.';
const NOT_CONFIRMED = 'Tarkista hintaluokkien summat ja vahvista ne, niin maksut tarkistetaan.';

type Built = { ready: true; registrants: Registrant[]; warnings: string[] } | { ready: false; reason: string };

/**
 * The registrants used for matching. A multi-price event is checked only after the treasurer has confirmed the price
 * amounts, because suggested amounts are only suggestions.
 */
export function buildRegistrants(sheet: Sheet, mapping: FormMapping, event: TaxEvent): Built {
  const built = previewRegistrants(sheet, mapping, event);
  if (built.ready && event.pricesCents.length >= 2 && !mapping.pricesConfirmed) return { ready: false, reason: NOT_CONFIRMED };
  return built;
}

/** The registrants as the mapping gives them, confirmed or not: the mapping preview shows them before confirmation. */
export function previewRegistrants(
  sheet: Sheet,
  mapping: FormMapping,
  event: TaxEvent,
): Built {
  const cols = (pred: (r: string) => boolean): number[] =>
    sheet.header.flatMap((h, i) => (pred(mapping.roles[h] ?? 'ignore') ? [i] : []));
  const nameRoles = ['name1', 'name2', 'name3'] as const;
  if (cols((r) => nameRoles.some((n) => n === r)).length === 0) return { ready: false, reason: NOT_READY };
  const priceCols = cols((r) => r === 'price');
  const prices = event.pricesCents;
  if (prices.length >= 2 && priceCols.length === 0) return { ready: false, reason: NOT_READY };

  const emailCols = cols((r) => r === 'email');
  const idCols = cols((r) => r === 'id');
  const payerCols = cols((r) => r === 'payerName');
  const joined = (r: readonly string[], idx: number[]) =>
    idx.map((i) => (r[i] ?? '').trim()).filter((v) => v !== '').join(' ');
  // An anonymous Forms response has "anonymous" in the login name column: it is no name.
  const named = (r: readonly string[], idx: number[]) =>
    joined(r, idx.filter((i) => fold(r[i] ?? '') !== 'anonymous'));

  const rowWarnings: string[] = [];
  const priceWarnings: string[] = [];
  const addUnique = (list: string[], w: string) => {
    if (!rowWarnings.includes(w) && !priceWarnings.includes(w)) list.push(w);
  };
  const idCount = new Map<string, number>();
  const registrants: Registrant[] = [];

  sheet.rows.forEach((r, n) => {
    const row = n + 2;
    const sources = nameRoles
      .map((role) => named(r, cols((x) => x === role)))
      .filter((s) => s !== '' && nameWords(s).length > 0);
    const payer = joined(r, payerCols);
    const email =
      emailCols
        .map((i) => (r[i] ?? '').trim())
        .find((v) => v !== '' && fold(v) !== 'anonymous')
        ?.toLowerCase() ?? '';
    if (sources.length === 0) addUnique(rowWarnings, `Ilmoittautuneella ei ole nimeä. (rivi ${row})`);

    const idValue = idCols.map((i) => (r[i] ?? '').trim()).find((v) => v !== '');
    const base = email || (idValue ? `id:${idValue}` : `nimi:${nameWords(sources[0] ?? '').join(' ')}`);
    const count = (idCount.get(base) ?? 0) + 1;
    idCount.set(base, count);
    if (email && count === 2) addUnique(rowWarnings, `Sama sähköposti on ilmoittautunut useammin kuin kerran. (${email})`);

    let expected: number | null;
    if (prices.length === 1) expected = prices[0]!;
    else if (priceCols.length === 0) expected = null;
    else {
      let sum = 0;
      let unknown = false;
      for (const i of priceCols) {
        const value = r[i] ?? '';
        // No default amount, not even for a blank answer: 0 € only when it was entered.
        const cents = mapping.prices[sheet.header[i]!]?.[value] ?? null;
        if (cents === null) {
          unknown = true;
          addUnique(priceWarnings, `Hintaluokalle "${value.trim() === '' ? '(tyhjä)' : value}" ei ole annettu summaa.`);
        } else sum += cents;
      }
      expected = unknown ? null : sum;
      if (expected !== null && prices.length > 0 && !prices.includes(expected)) {
        addUnique(priceWarnings, `Odotettu summa ${formatCents(expected)} € ei ole yksikään tapahtuman linkkien hinnoista.`);
      }
    }

    registrants.push({
      id: count === 1 ? base : `${base} #${count}`,
      row,
      displayName: sources[0] ?? '',
      email,
      nameSources: sources.map(nameWords),
      payerSources: payer !== '' && nameWords(payer).length > 0 ? [nameWords(payer)] : [],
      expectedCents: expected,
    });
  });

  return { ready: true, registrants, warnings: [...rowWarnings, ...priceWarnings] };
}
