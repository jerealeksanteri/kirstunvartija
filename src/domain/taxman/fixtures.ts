/** Test fixtures for Maksuvalvonta: Forms exports, OP statements and domain objects. Fake data only. */
import { strToU8, zipSync } from 'fflate';
import { ledger, mobilePayRef, mpCsv } from '../bookkeeping/fixtures';
import { DEFAULT_BOOKKEEPING } from '../bookkeeping/settings';
import type { EventItem } from '../catalogue';
import type { UsedPayment } from '../data';
import type { TaxEvent } from './events';
import type { RegistrationInput, TaxmanInput } from './index';
import { matchEvents, type MatchInput, type MatchResult } from './match';
import { nameWords } from './names';
import type { TaxPayment } from './payments';
import { readRegistrationTable, type Registrant } from './registrations';
import { defaultTaxman } from './settings';
import { emptyState } from './store';

export interface FormsXlsxOptions {
  inlineStrings?: boolean;
  richText?: boolean;
  /** Cell reference (e.g. "B2") to a number written as a numeric cell. */
  numbers?: Record<string, number>;
  emptyTrailingRows?: number;
  sheetPath?: string;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function colLetters(i: number): string {
  let n = i + 1;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Text as <t> directly, or as runs with a formatting run and a phonetic run that must be ignored. */
function textXml(s: string, rich: boolean): string {
  if (!rich) return `<t xml:space="preserve">${esc(s)}</t>`;
  const mid = Math.ceil(s.length / 2);
  return (
    `<r><t xml:space="preserve">${esc(s.slice(0, mid))}</t></r>` +
    `<r><rPr><b/></rPr><t xml:space="preserve">${esc(s.slice(mid))}</t></r>` +
    `<rPh sb="0" eb="1"><t>PHONETIC</t></rPh>`
  );
}

export function formsXlsx(header: string[], rows: string[][], opts: FormsXlsxOptions = {}): Uint8Array {
  const sheetPath = opts.sheetPath ?? 'xl/worksheets/sheet1.xml';
  const shared: string[] = [];
  const all: string[][] = [header, ...rows];
  for (let i = 0; i < (opts.emptyTrailingRows ?? 0); i++) all.push(header.map(() => ''));
  const rich = opts.richText ?? false;

  const rowXml = all.map((row, r) => {
    const cells = row.map((value, c) => {
      const ref = `${colLetters(c)}${r + 1}`;
      const num = opts.numbers?.[ref];
      if (num !== undefined) return `<c r="${ref}"><v>${num}</v></c>`;
      if (value === '') return `<c r="${ref}"/>`;
      if (opts.inlineStrings) return `<c r="${ref}" t="inlineStr"><is>${textXml(value, rich)}</is></c>`;
      shared.push(value);
      return `<c r="${ref}" t="s"><v>${shared.length - 1}</v></c>`;
    });
    return `<row r="${r + 1}">${cells.join('')}</row>`;
  });

  const sheet =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowXml.join('')}</sheetData></worksheet>`;
  const sst =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${shared.length}" uniqueCount="${shared.length}">` +
    shared.map((s) => `<si>${textXml(s, rich)}</si>`).join('') +
    `</sst>`;
  const workbook =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`;
  const target = sheetPath.replace(/^xl\//, '');
  const rels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="${target}"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>` +
    `</Relationships>`;
  const types =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>`;

  return zipSync({
    '[Content_Types].xml': strToU8(types),
    'xl/workbook.xml': strToU8(workbook),
    'xl/_rels/workbook.xml.rels': strToU8(rels),
    'xl/sharedStrings.xml': strToU8(sst),
    [sheetPath]: strToU8(sheet),
  });
}

export interface TaxOpRow {
  date: string;
  amount: string;
  payer?: string;
  ref?: string;
  message?: string;
  archive: string;
  explanation?: string;
}

const TAX_OP_HEADER = [
  'Kirjauspäivä', 'Arvopäivä', 'Määrä EUROA', 'Laji', 'Selitys', 'Saaja/Maksaja',
  'Saajan tilinumero ja pankin BIC', 'Viite', 'Viesti', 'Arkistointitunnus',
];

const quoteCell = (v: string) => (/[";\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** An OP statement like Kirjanpito's `opCsv`, but the caller sets the archive id. */
export function taxOpCsv(rows: TaxOpRow[]): Uint8Array {
  const lines = rows.map((r) =>
    [
      r.date, r.date, r.amount, 'Tilisiirto', r.explanation ?? 'TILISIIRTO', r.payer ?? '', '',
      r.ref ?? '', r.message ?? '', r.archive,
    ].map(quoteCell).join(';'),
  );
  return new TextEncoder().encode([TAX_OP_HEADER.join(';'), ...lines].join('\n') + '\n');
}

export interface FormsCsvOptions {
  encoding?: 'utf-8' | 'windows-1252';
  delimiter?: ';' | ',';
}

/** A Forms-style CSV export. windows-1252 maps characters below U+0100 to single bytes and € to 0x80. */
export function formsCsv(header: string[], rows: string[][], opts: FormsCsvOptions = {}): Uint8Array {
  const delimiter = opts.delimiter ?? ';';
  const q = (v: string) => (/["\r\n;,]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const text = [header, ...rows].map((r) => r.map(q).join(delimiter)).join('\n') + '\n';
  if ((opts.encoding ?? 'utf-8') === 'utf-8') return new TextEncoder().encode(text);
  return Uint8Array.from(text, (ch) => (ch === '€' ? 0x80 : ch.charCodeAt(0) & 0xff));
}

/** A registrant; name sources default to the display name and the id to its `nimi:` form. */
export function registrant(partial: Partial<Registrant> & { readonly displayName: string }): Registrant {
  const words = nameWords(partial.displayName);
  return {
    id: `nimi:${words.join(' ')}`,
    row: 2,
    email: '',
    nameSources: [words],
    payerSources: [],
    expectedCents: 1500,
    ...partial,
  };
}

/** A MobilePay sale by default. */
export function payment(partial: Partial<TaxPayment> & { readonly id: string }): TaxPayment {
  return {
    channel: 'mobilepay',
    kind: 'payment',
    date: '2026-11-20',
    amountCents: 1500,
    payerName: '',
    texts: [''],
    salesPoint: '12345',
    ...partial,
  };
}

/** A selectable event with reference 1834 and price 15,00 € by default; the id defaults to the reference. */
export function taxEvent(partial: Partial<TaxEvent> = {}): TaxEvent {
  const { reference = '1834', name = 'Pikkujoulut' } = partial;
  return {
    reference,
    name,
    title: name,
    label: `${name} (viite ${reference})`,
    pricesCents: [1500],
    start: '2026-11-01',
    due: '2026-12-01',
    salesPoints: ['12345'],
    linkUrl: null,
    status: 'unchecked',
    selectable: true,
    blockedReason: null,
    ...partial,
    id: partial.id ?? reference,
  };
}

/** Pikkujoulut of two years on the same reference. */
export const e26: EventItem = {
  id: 'e26', reference: '1834', name: 'Pikkujoulut', start: '2026-11-01', due: '2026-11-30', status: 'checked',
};
export const e27: EventItem = { ...e26, id: 'e27', start: '2027-11-01', due: '2027-11-30', status: 'unchecked' };

export const matti = registrant({ id: 'matti', displayName: 'Matti Meikäläinen' });

/** Matti's MobilePay payment with the reference of both years. */
export const paid = (date: string, over: Partial<TaxPayment> = {}): TaxPayment =>
  payment({ id: `mp:sale:${date}`, date, payerName: 'Matti Meikäläinen', texts: ['1834'], ...over });

export interface BothOptions {
  readonly e26Status?: EventItem['status'];
  /** Ids of the selected events, in input order; both years by default. */
  readonly selected?: readonly string[];
  /** Other events besides the two years. */
  readonly others?: readonly EventItem[];
  /** By event id; Matti alone when missing, null = no registrations yet. */
  readonly registrants?: Readonly<Record<string, readonly Registrant[] | null>>;
  readonly directRefs?: readonly string[];
  /** Sales points of an event's own links by event id; 12345 by default. */
  readonly salesPoints?: Readonly<Record<string, readonly string[]>>;
  /** Sales points of all links by reference; none by default. */
  readonly referencePoints?: Readonly<Record<string, readonly string[]>>;
  readonly used?: readonly UsedPayment[];
  readonly decisions?: MatchInput['decisions'];
}

/** Matches the payments against the selected ones of the two years. */
export function both(payments: TaxPayment | readonly TaxPayment[], o: BothOptions = {}): MatchResult {
  const allEvents = [e27, { ...e26, status: o.e26Status ?? 'checked' }, ...(o.others ?? [])];
  return matchEvents({
    events: (o.selected ?? ['e26', 'e27']).map((id) => {
      const registrants = o.registrants?.[id];
      return {
        event: taxEvent({ ...allEvents.find((e) => e.id === id)!, salesPoints: o.salesPoints?.[id] ?? ['12345'] }),
        registrants: registrants === undefined ? [matti] : registrants,
        notReadyReason: registrants === null ? 'Ei valmis.' : null,
      };
    }),
    allEvents,
    payments: 'id' in payments ? [payments] : payments,
    knownRefs: new Set([...allEvents.map((e) => e.reference), '2045']),
    directRefs: new Set(o.directRefs ?? []),
    referencePoints: new Map(Object.entries(o.referencePoints ?? {}).map(([ref, points]) => [ref, new Set(points)] as const)),
    used: o.used ?? [],
    eventSalesPoint: '12345',
    today: '2027-12-17',
    decisions: o.decisions ?? {},
  });
}

/* A whole run of two events: `base`. */

const salesPoints = [{ id: 'sp1', label: 'Tapahtumat', number: '12345' }];
export const X = taxEvent();
export const Y = taxEvent({ reference: '1847', name: 'Kevätretki', pricesCents: [2000], start: '2026-11-10' });

/** A registration file with one name on each row; without roles for its columns when `mapped` is false. */
export const reg = (rows: string[][], mapped = true): RegistrationInput => {
  const table = readRegistrationTable('ilmo.xlsx', formsXlsx(['Nimi'], rows));
  return { fileName: 'ilmo.xlsx', table, mapping: { roles: mapped ? { Nimi: 'name1' } : {}, prices: {}, pricesConfirmed: false, suggested: {} } };
};

/** One sales point: a sale with the reference of 1834, and one without a reference that suits 1847. */
export const mpRows = ledger('12345', [
  { date: '2026-11-20', sales: [{ cents: 1500, message: '1834' }] },
  { date: '2026-11-21', sales: [{ cents: 2000 }] },
]).map((r) => (r.type === 'Toteutunut' ? { ...r, name: r.bookingDate === '2026-11-20' ? 'Matti Meikäläinen' : 'Liisa Virtanen' } : r));
export const op = taxOpCsv([
  { date: '2026-11-22', amount: '15,00', payer: 'Pekka Peloton', ref: '1834', archive: 'A1' },
  { date: '2026-11-23', amount: '35,00', payer: 'VIPPS MOBILEPAY AS,', ref: mobilePayRef('12345', '2026-11-20').bank, explanation: 'VIITESIIRTO', archive: 'A2' },
]);

export const base = (over: Partial<TaxmanInput> = {}): TaxmanInput => ({
  selected: [X, Y],
  paymentFiles: [
    { name: 'mp.csv', bytes: mpCsv(mpRows) },
    { name: 'op.csv', bytes: op },
  ],
  registrations: {
    '1834': reg([['Matti Meikäläinen'], ['Pekka Peloton'], ['Maija Maksamaton']]),
    '1847': reg([['Liisa Virtanen']]),
  },
  allEvents: [X, Y],
  knownRefs: new Set(['1834', '1847']),
  directRefs: new Set(),
  referencePoints: new Map(),
  used: [],
  state: emptyState(),
  bookkeeping: DEFAULT_BOOKKEEPING,
  taxman: defaultTaxman(salesPoints),
  salesPoints,
  today: '2026-12-17',
  ...over,
});
