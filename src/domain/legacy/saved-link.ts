import { toIsoDate } from '../format';
import type { Payment } from '../payment';

export type LinkStatus = 'unchecked' | 'checked';

export interface SavedLink extends Payment {
  readonly savedAt: number;
  readonly id: string;
  /** ISO date the payment instruction starts; '' when unknown. */
  readonly start: string;
  readonly status: LinkStatus;
}

/** Same link for the same event and due date counts as a duplicate. */
export function isSameLink(a: Payment, b: Payment): boolean {
  return a.url === b.url && a.event === b.event && a.due === b.due;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Start of an old link: its save date, but never later than the due date. */
function deriveStart(savedAt: unknown, due: string): string {
  if (typeof savedAt === 'number' && savedAt > 0) {
    const saved = toIsoDate(new Date(savedAt));
    return due && saved > due ? due : saved;
  }
  return due;
}

/**
 * Drops entries that are not well-formed (e.g. edited by hand), filling optional fields.
 * `migrated` is true when id, start or status had to be filled in.
 */
export function normaliseSavedLink(
  item: unknown,
  newId: () => string,
): { link: SavedLink; migrated: boolean } | null {
  if (!item || typeof item !== 'object') return null;
  const o = item as Partial<Record<keyof SavedLink, unknown>>;
  if (typeof o.url !== 'string' || typeof o.phone !== 'string' || typeof o.amount !== 'number') return null;
  const due = typeof o.due === 'string' ? o.due : '';
  const hasId = typeof o.id === 'string' && o.id !== '';
  const hasStart = typeof o.start === 'string' && (o.start === '' || ISO_DATE.test(o.start));
  const hasStatus = o.status === 'unchecked' || o.status === 'checked';
  const link: SavedLink = {
    url: o.url,
    phone: o.phone,
    amount: o.amount,
    reference: typeof o.reference === 'string' ? o.reference : '',
    event: typeof o.event === 'string' ? o.event : '',
    due,
    lock: typeof o.lock === 'boolean' ? o.lock : o.url.includes('lock=1'),
    savedAt: typeof o.savedAt === 'number' ? o.savedAt : 0,
    id: hasId ? (o.id as string) : newId(),
    start: hasStart ? (o.start as string) : deriveStart(o.savedAt, due),
    status: hasStatus ? (o.status as LinkStatus) : 'unchecked',
  };
  return { link, migrated: !(hasId && hasStart && hasStatus) };
}

/** Error text when the start date is after the due date, otherwise null. */
export function checkStart(start: string, due: string): string | null {
  return start && due && start > due ? 'Aloituspäivä ei voi olla eräpäivän jälkeen.' : null;
}

/** Saves a payment at the front; re-saving the same link keeps its id and status. */
export function withSaved(
  list: readonly SavedLink[],
  payment: Payment,
  start: string,
  now: number,
  today: string,
  newId: () => string,
): SavedLink[] {
  const existing = list.find((s) => isSameLink(s, payment));
  const saved: SavedLink = {
    ...payment,
    savedAt: now,
    id: existing?.id ?? newId(),
    start: start || today,
    status: existing?.status ?? 'unchecked',
  };
  return [saved, ...list.filter((s) => s !== existing)];
}

export function setStatus(list: readonly SavedLink[], ids: ReadonlySet<string>, status: LinkStatus): SavedLink[] {
  return list.map((s) => (ids.has(s.id) && s.status !== status ? { ...s, status } : s));
}
