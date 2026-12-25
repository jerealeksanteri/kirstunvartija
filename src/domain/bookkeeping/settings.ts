import { texts } from '../../texts';
import { parseDate } from './values';

export interface OpColumns {
  bookingDate: string; valueDate: string; amount: string; kind: string; explanation: string;
  payer: string; payerAccount: string; reference: string; message: string; archiveId: string;
}

export interface MpColumns {
  salesPoint: string; shortNumber: string; bookingDate: string; type: string; amount: string;
  balance: string; message: string; payoutReference: string; plannedPayoutDate: string;
}

export interface MpTypes {
  sale: string; refund: string; fees: string; payout: string; topUp: string; creditNote: string; correction: string;
}

export interface BookkeepingSettings {
  /** Payer names that identify MobilePay payouts on the bank statement. */
  readonly payerNames: readonly string[];
  readonly statementExplanation: string;
  /** Regular expression with a `myyntipaikka` group and an optional `paiva` (DDMMYY) group. */
  readonly referencePattern: string;
  readonly refIgnoreSpaces: boolean;
  readonly refIgnoreLeadingZeros: boolean;
  readonly types: Readonly<MpTypes>;
  readonly opColumns: Readonly<OpColumns>;
  readonly mpColumns: Readonly<MpColumns>;
}

export const DEFAULT_BOOKKEEPING: BookkeepingSettings = {
  payerNames: ['VIPPS MOBILEPAY AS', 'VIPPS'],
  statementExplanation: 'VIITESIIRTO',
  referencePattern: '^0?2(?<myyntipaikka>\\d{8})001(?<paiva>\\d{6})\\d$',
  refIgnoreSpaces: true,
  refIgnoreLeadingZeros: true,
  types: {
    sale: 'Toteutunut',
    refund: 'Hyvitys',
    fees: 'Palkkiot vähennetty',
    payout: 'Maksu suunniteltu',
    topUp: 'Laskutettu saldon korotus',
    creditNote: 'Hyvityslasku',
    correction: 'Korjaus',
  },
  opColumns: {
    bookingDate: 'Kirjauspäivä',
    valueDate: 'Arvopäivä',
    amount: 'Määrä EUROA',
    kind: 'Laji',
    explanation: 'Selitys',
    payer: 'Saaja/Maksaja',
    payerAccount: 'Saajan tilinumero ja pankin BIC',
    reference: 'Viite',
    message: 'Viesti',
    archiveId: 'Arkistointitunnus',
  },
  mpColumns: {
    salesPoint: 'Myyntipaikka',
    shortNumber: 'MSN/MobilePay-lyhytnumero',
    bookingDate: 'Kirjauspäivä',
    type: 'Tyyppi',
    amount: 'Summa',
    balance: 'Saldo',
    message: 'Viesti',
    payoutReference: 'Tilaustunnus/Viite',
    plannedPayoutDate: 'Suunniteltu maksupäivä',
  },
};

/* ---------------------------------------------------------- Report columns */

/**
 * Names of the short number column before and after 12 January 2027, in Finnish and in English. The day the report is
 * downloaded decides the name, not the period that it covers.
 */
const SHORT_NUMBER_NAMES: readonly (readonly string[])[] = [
  ['MSN/MobilePay-lyhytnumero', 'MSN/Vipps-numero'],
  ['MSN/MobilePay number', 'MSN/Vipps number'],
];

/**
 * The report's columns as `matchColumns` wants them. When the settings have either name of the short number column,
 * both are accepted, the one in the settings first. A name of the user's own is the only one accepted.
 */
export function reportColumnNames(s: BookkeepingSettings): Readonly<Record<keyof MpColumns, string | readonly string[]>> {
  const own = s.mpColumns.shortNumber;
  const known = SHORT_NUMBER_NAMES.find((names) => names.some((n) => n.toLowerCase() === own.trim().toLowerCase()));
  return { ...s.mpColumns, shortNumber: known ? [own, ...known] : own };
}

/* --------------------------------------------------------------- Validate */

function compile(pattern: string): RegExp | null {
  try {
    return new RegExp(pattern);
  } catch {
    return null;
  }
}

/** Trims every value of a record of names; reports blank ones under `${prefix}:${key}`. */
function trimNames<T extends object>(
  names: Readonly<T>,
  prefix: string,
  message: string,
  errors: Record<string, string>,
): T {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(names) as [string, string][]) {
    out[key] = value.trim();
    if (!out[key]) errors[`${prefix}:${key}`] = message;
  }
  return out as T;
}

/** Validates and normalises user input; errors are keyed "bk:<field>". */
export function validateBookkeeping(d: BookkeepingSettings): { settings: BookkeepingSettings | null; errors: Record<string, string> } {
  const words = texts.bookkeeping.settings;
  const errors: Record<string, string> = {};

  const payerNames = d.payerNames.map((n) => n.trim()).filter(Boolean);
  if (!payerNames.length) errors['bk:payerNames'] = words.payerNames;

  const statementExplanation = d.statementExplanation.trim();
  if (!statementExplanation) errors['bk:statementExplanation'] = words.explanation;

  const referencePattern = d.referencePattern.trim();
  if (!compile(referencePattern)) errors['bk:referencePattern'] = words.pattern;
  else if (!/\(\?<myyntipaikka>/.test(referencePattern)) {
    errors['bk:referencePattern'] = words.patternGroup;
  }

  const types = trimNames(d.types, 'bk:type', words.typeName, errors);
  // Report rows are mapped by name, so two types with one name would send every such row to the later type.
  const typeNames = new Set<string>();
  for (const [key, name] of Object.entries(types) as [keyof MpTypes, string][]) {
    const folded = name.toLowerCase();
    if (!folded) continue;
    if (typeNames.has(folded)) errors[`bk:type:${key}`] = words.sameType;
    typeNames.add(folded);
  }
  const opColumns = trimNames(d.opColumns, 'bk:op', words.columnName, errors);
  const mpColumns = trimNames(d.mpColumns, 'bk:mp', words.columnName, errors);

  if (Object.keys(errors).length) return { settings: null, errors };
  return {
    settings: {
      payerNames, statementExplanation, referencePattern,
      refIgnoreSpaces: d.refIgnoreSpaces,
      refIgnoreLeadingZeros: d.refIgnoreLeadingZeros,
      types, opColumns, mpColumns,
    },
    errors,
  };
}

/* ------------------------------------------------------------------ Parse */

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Non-empty string values override the defaults, key by key. */
function mergeNames<T extends object>(defaults: Readonly<T>, raw: unknown): T {
  const src = isRecord(raw) ? raw : {};
  const out: Record<string, string> = {};
  for (const [key, fallback] of Object.entries(defaults) as [string, string][]) {
    const v = src[key];
    out[key] = typeof v === 'string' && v.trim() ? v : fallback;
  }
  return out as T;
}

/** Reads stored or imported bookkeeping settings; anything missing or invalid falls back to the defaults. */
export function parseBookkeeping(data: unknown): BookkeepingSettings {
  const o = isRecord(data) ? data : {};
  const def = DEFAULT_BOOKKEEPING;
  const names = Array.isArray(o.payerNames) ? o.payerNames.filter((n): n is string => typeof n === 'string') : null;
  return {
    payerNames: names && names.some((n) => n.trim()) ? names : def.payerNames,
    statementExplanation: typeof o.statementExplanation === 'string' && o.statementExplanation.trim()
      ? o.statementExplanation : def.statementExplanation,
    referencePattern: typeof o.referencePattern === 'string' && o.referencePattern.trim()
      ? o.referencePattern : def.referencePattern,
    refIgnoreSpaces: typeof o.refIgnoreSpaces === 'boolean' ? o.refIgnoreSpaces : def.refIgnoreSpaces,
    refIgnoreLeadingZeros: typeof o.refIgnoreLeadingZeros === 'boolean' ? o.refIgnoreLeadingZeros : def.refIgnoreLeadingZeros,
    types: mergeNames(def.types, o.types),
    opColumns: mergeNames(def.opColumns, o.opColumns),
    mpColumns: mergeNames(def.mpColumns, o.mpColumns),
  };
}

/* ------------------------------------------------------ Reference helpers */

/** Normalised form of a reference for comparing payouts to statement rows. */
export function referenceKey(raw: string, s: BookkeepingSettings): string {
  let key = raw.trim();
  if (s.refIgnoreSpaces) key = key.replace(/\s+/g, '');
  if (s.refIgnoreLeadingZeros) key = key.replace(/^0+/, '');
  return key;
}

function matchReference(raw: string, s: BookkeepingSettings): RegExpExecArray | null {
  return compile(s.referencePattern)?.exec(raw.replace(/\s+/g, '')) ?? null;
}

/** Tests the pattern against the reference with whitespace removed; returns the `myyntipaikka` group without leading zeros, or null. */
export function salesPointFromReference(raw: string, s: BookkeepingSettings): string | null {
  const group = matchReference(raw, s)?.groups?.myyntipaikka;
  if (!group) return null;
  return group.replace(/^0+/, '') || '0';
}

/** ISO date from the optional `paiva` group (DDMMYY), or null. */
export function settlementDateFromReference(raw: string, s: BookkeepingSettings): string | null {
  const m = /^(\d{2})(\d{2})(\d{2})$/.exec(matchReference(raw, s)?.groups?.paiva ?? '');
  return m ? parseDate(`${m[1]}.${m[2]}.20${m[3]}`) : null;
}
