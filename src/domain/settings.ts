import { DEFAULT_BOOKKEEPING, parseBookkeeping, validateBookkeeping, type BookkeepingSettings } from './bookkeeping/settings';
import { ACCENTS, DEFAULT_ACCENT_ID } from './accents';
import type { Catalogue } from './catalogue';
import { formatIban, isValidBic, isValidIban, normaliseBic } from './iban';
import { isValidPhone } from './payment';
import { defaultTaxman, parseTaxman, validateTaxman, type TaxmanSettings } from './taxman/settings';
import { DEFAULT_TEMPLATE } from './template';

export interface Organisation {
  readonly name: string;
  /** Formatted in groups of four, e.g. "FI21 1234 5600 0007 85". */
  readonly iban: string;
  /** Optional; '' when not given. */
  readonly bic: string;
}

export interface SalesPoint {
  readonly id: string;
  readonly label: string;
  /** MobilePay short number, 5–6 digits. */
  readonly number: string;
}

export interface Settings {
  readonly organisation: Organisation;
  readonly salesPoints: readonly SalesPoint[];
  readonly accent: string;
  /** Custom payment-instruction template, or null for the built-in default. */
  readonly template: string | null;
  readonly bookkeeping: BookkeepingSettings;
  readonly taxman: TaxmanSettings;
}

/** Same shape as Settings, but values are raw user input. */
export type SettingsDraft = Settings;

/** Field errors keyed by "name" | "iban" | "bic" | "sp:<id>:label" | "sp:<id>:number" | "tx:*" | "bk:*" (see bookkeeping/settings). */
export type SettingsErrors = Readonly<Record<string, string>>;

export const SETTINGS_FILE_APP = 'mobilepay-helper';
/** Version 3 and older have only settings. */
export const SETTINGS_FILE_VERSION = 4;

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function emptySettings(): SettingsDraft {
  return {
    organisation: { name: '', iban: '', bic: '' },
    salesPoints: [{ id: newId(), label: '', number: '' }],
    accent: DEFAULT_ACCENT_ID,
    template: null,
    bookkeeping: DEFAULT_BOOKKEEPING,
    taxman: defaultTaxman([]),
  };
}

/** Validates and normalises user input. Fully blank sales-point rows are ignored. */
export function validateSettings(d: SettingsDraft): { settings: Settings | null; errors: SettingsErrors } {
  const errors: Record<string, string> = {};
  const name = d.organisation.name.trim();
  const iban = d.organisation.iban.trim();
  const bic = normaliseBic(d.organisation.bic);

  if (!name) errors.name = 'Anna yhdistyksen nimi.';
  if (!iban) errors.iban = 'Anna tilinumero IBAN-muodossa.';
  else if (!isValidIban(iban)) errors.iban = 'Tilinumero ei ole kelvollinen IBAN. Tarkista numerot.';
  if (bic && !isValidBic(bic)) errors.bic = 'BIC on 8 tai 11 merkkiä, esim. OKOYFIHH.';

  const salesPoints: SalesPoint[] = [];
  const seen = new Set<string>();
  for (const sp of d.salesPoints) {
    const label = sp.label.trim();
    const number = sp.number.replace(/\s/g, '');
    if (!label && !number) continue;
    if (!label) errors[`sp:${sp.id}:label`] = 'Anna myyntipaikalle nimi.';
    if (!isValidPhone(number)) errors[`sp:${sp.id}:number`] = 'Lyhytnumerossa on 5–6 numeroa.';
    else if (seen.has(number)) errors[`sp:${sp.id}:number`] = 'Sama numero on jo listalla.';
    seen.add(number);
    salesPoints.push({ id: sp.id, label, number });
  }

  const bk = validateBookkeeping(d.bookkeeping);
  Object.assign(errors, bk.errors);

  const tx = validateTaxman(d.taxman, salesPoints);
  Object.assign(errors, tx.errors);

  if (Object.keys(errors).length || !bk.settings || !tx.settings) return { settings: null, errors };

  const template = d.template?.trim() && d.template.trim() !== DEFAULT_TEMPLATE.trim() ? d.template : null;
  return {
    settings: {
      organisation: { name, iban: formatIban(iban), bic },
      salesPoints,
      accent: ACCENTS.some((a) => a.id === d.accent) ? d.accent : DEFAULT_ACCENT_ID,
      template,
      bookkeeping: bk.settings,
      taxman: tx.settings,
    },
    errors,
  };
}

/** JSON written by "Vie tiedot". Nothing from Maksuvalvonta but its settings: its decisions have people's names. */
export function toSettingsFile(s: Settings, c: Catalogue): object {
  return {
    app: SETTINGS_FILE_APP,
    version: SETTINGS_FILE_VERSION,
    ...s,
    salesPoints: s.salesPoints.map(({ label, number }) => ({ label, number })),
    standardRefs: c.refs,
    events: c.events,
    links: c.links,
  };
}

const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

/**
 * Reads a settings file (or the stored settings) tolerantly into a draft.
 * Returns null when it does not look like settings at all, or has a later version
 * number than this app writes. The draft still goes through validateSettings before use.
 */
export function parseSettings(data: unknown): SettingsDraft | null {
  if (!data || typeof data !== 'object') return null;
  const o = data as Record<string, unknown>;
  if (typeof o.version === 'number' && o.version > SETTINGS_FILE_VERSION) return null;
  const org = o.organisation as Record<string, unknown> | undefined;
  if (!org || typeof org !== 'object') return null;
  const points = Array.isArray(o.salesPoints) ? o.salesPoints : [];
  const salesPoints = points
    .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object')
    .map((p) => ({ id: str(p.id) || newId(), label: str(p.label), number: str(p.number) }));
  return {
    organisation: { name: str(org.name), iban: str(org.iban), bic: str(org.bic) },
    salesPoints,
    accent: str(o.accent) || DEFAULT_ACCENT_ID,
    template: typeof o.template === 'string' ? o.template : null,
    bookkeeping: parseBookkeeping(o.bookkeeping),
    taxman: parseTaxman(o.taxman, salesPoints),
  };
}
