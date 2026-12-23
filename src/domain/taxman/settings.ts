import { texts } from '../../texts';
import type { SalesPoint } from '../settings';

export type Role = 'ignore' | 'email' | 'name1' | 'name2' | 'name3' | 'price' | 'payerName' | 'id';

const ROLES: readonly Role[] = ['ignore', 'email', 'name1', 'name2', 'name3', 'price', 'payerName', 'id'];

/** Headers and roles only; never any registration data. */
export interface MappingTemplate {
  readonly name: string;
  /** header → role (never 'ignore') */
  readonly roles: Readonly<Record<string, Role>>;
}

export interface TaxmanSettings {
  /** Short number of the sales point for event payments; '' only when there are no sales points. */
  readonly salesPoint: string;
  readonly customerNameColumn: string;
  readonly paymentIdColumn: string;
  /** null = DEFAULT_REMINDER */
  readonly reminderTemplate: string | null;
  /** null = DEFAULT_COLLECTION */
  readonly collectionTemplate: string | null;
  readonly mappingTemplates: readonly MappingTemplate[];
}

export const DEFAULT_REMINDER = `Hei[ {nimi}],

muistutus: maksua tapahtumasta {tapahtuma} ei ole vielä näkynyt. Maksu oli määrä maksaa viimeistään {erapaiva}.

- Summa: {summa}
- Viite: {viite}
- Saaja: {saaja}
- Tilinumero: {tilinumero}
[MobilePay: {linkki}]

Jos olet jo maksanut, vastaa tähän viestiin ja kerro maksupäivä ja maksajan nimi.

---

Hi[ {nimi}],

this is a reminder that we have not yet received your payment for {tapahtuma}, which was due on {erapaiva}.

- Amount: {summa}
- Reference: {viite}
- Recipient: {saaja}
- Account number: {tilinumero}
[MobilePay: {linkki}]

If you have already paid, reply to this message and tell us the payment date and the payer's name.`;

export const DEFAULT_COLLECTION = `Hei[ {nimi}],

ilmoittautuessasi tapahtumaan {tapahtuma} hyväksyit, että lippu maksetaan joka tapauksessa. Maksua ei ole vielä näkynyt, vaikka eräpäivä {erapaiva} on mennyt ja sinua on muistutettu.

Maksa {summa} viipymättä:

- Summa: {summa}
- Viite: {viite}
- Saaja: {saaja}
- Tilinumero: {tilinumero}
[MobilePay: {linkki}]

Jos olet jo maksanut, vastaa tähän viestiin ja kerro maksupäivä ja maksajan nimi.

---

Hi[ {nimi}],

when you registered for {tapahtuma} you agreed that the ticket is paid in any case. We have not yet seen your payment, even though the due date {erapaiva} has passed and you have been reminded.

Please pay {summa} without delay:

- Amount: {summa}
- Reference: {viite}
- Recipient: {saaja}
- Account number: {tilinumero}
[MobilePay: {linkki}]

If you have already paid, reply to this message and tell us the payment date and the payer's name.`;

const DEFAULT_CUSTOMER_NAME_COLUMN = 'Asiakkaan nimi';
const DEFAULT_PAYMENT_ID_COLUMN = 'PSP-viite';

/** The first one whose name, in the treasurer's own words, has events in it, first in Finnish, then in English; otherwise the first. */
function defaultSalesPoint(salesPoints: readonly SalesPoint[]): SalesPoint | null {
  const named = (word: string) => salesPoints.find((p) => p.label.toLowerCase().includes(word));
  return named('tapahtum') ?? named('event') ?? salesPoints[0] ?? null;
}

export function defaultTaxman(salesPoints: readonly SalesPoint[]): TaxmanSettings {
  return {
    salesPoint: defaultSalesPoint(salesPoints)?.number ?? '',
    customerNameColumn: DEFAULT_CUSTOMER_NAME_COLUMN,
    paymentIdColumn: DEFAULT_PAYMENT_ID_COLUMN,
    reminderTemplate: null,
    collectionTemplate: null,
    mappingTemplates: [],
  };
}

/** The stored sales point, or the default when it is no longer in the list. */
export function effectiveSalesPoint(tx: TaxmanSettings, salesPoints: readonly SalesPoint[]): { value: string; replaced: boolean } {
  if (salesPoints.some((p) => p.number === tx.salesPoint)) return { value: tx.salesPoint, replaced: false };
  // '' means "never chosen" (e.g. first launch): the default applies, but nothing was replaced.
  if (tx.salesPoint === '') return { value: defaultSalesPoint(salesPoints)?.number ?? '', replaced: false };
  return { value: defaultSalesPoint(salesPoints)?.number ?? '', replaced: true };
}

export function salesPointNotice(tx: TaxmanSettings, salesPoints: readonly SalesPoint[]): string | null {
  if (!salesPoints.length) return texts.settings.eventSales.none;
  const eff = effectiveSalesPoint(tx, salesPoints);
  if (!eff.replaced) return null;
  const sp = salesPoints.find((p) => p.number === eff.value);
  if (!sp) return null;
  return texts.settings.eventSales.replaced(sp.label, sp.number);
}

const str = (v: unknown, fallback: string): string => {
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  return fallback;
};
const tpl = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);

function parseMappingTemplates(v: unknown): MappingTemplate[] {
  if (!Array.isArray(v)) return [];
  const out: MappingTemplate[] = [];
  for (const item of v) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const name = typeof o.name === 'string' ? o.name.trim() : '';
    if (!name || !o.roles || typeof o.roles !== 'object' || Array.isArray(o.roles)) continue;
    const roles: Record<string, Role> = {};
    for (const [header, role] of Object.entries(o.roles as Record<string, unknown>)) {
      if (typeof role === 'string' && role !== 'ignore' && (ROLES as readonly string[]).includes(role)) roles[header] = role as Role;
    }
    out.push({ name, roles });
  }
  return out;
}

/** Tolerant, field by field. An unknown stored sales point is kept as it is. */
export function parseTaxman(data: unknown, salesPoints: readonly SalesPoint[]): TaxmanSettings {
  const def = defaultTaxman(salesPoints);
  if (!data || typeof data !== 'object' || Array.isArray(data)) return def;
  const o = data as Record<string, unknown>;
  return {
    salesPoint: str(o.salesPoint, def.salesPoint),
    customerNameColumn: str(o.customerNameColumn, def.customerNameColumn),
    paymentIdColumn: str(o.paymentIdColumn, def.paymentIdColumn),
    reminderTemplate: tpl(o.reminderTemplate),
    collectionTemplate: tpl(o.collectionTemplate),
    mappingTemplates: parseMappingTemplates(o.mappingTemplates),
  };
}

const sameAsDefault = (t: string | null, def: string): string | null => (t && t.trim() && t.trim() !== def.trim() ? t : null);

export function validateTaxman(
  d: TaxmanSettings,
  _salesPoints: readonly SalesPoint[],
): { settings: TaxmanSettings | null; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const customerNameColumn = d.customerNameColumn.trim();
  const paymentIdColumn = d.paymentIdColumn.trim();
  if (!customerNameColumn) errors['tx:customerNameColumn'] = texts.settings.errors.columnName;
  if (!paymentIdColumn) errors['tx:paymentIdColumn'] = texts.settings.errors.columnName;
  if (Object.keys(errors).length) return { settings: null, errors };
  return {
    settings: {
      salesPoint: d.salesPoint,
      customerNameColumn,
      paymentIdColumn,
      reminderTemplate: sameAsDefault(d.reminderTemplate, DEFAULT_REMINDER),
      collectionTemplate: sameAsDefault(d.collectionTemplate, DEFAULT_COLLECTION),
      mappingTemplates: d.mappingTemplates,
    },
    errors,
  };
}
