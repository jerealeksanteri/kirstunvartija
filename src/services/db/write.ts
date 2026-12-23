import type { EventItem, LinkItem, StandardRef } from '../../domain/catalogue';
import type { AppData, UsedPayment } from '../../domain/data';
import type { Debt, DebtContact } from '../../domain/debts';
import { wellFormedText } from '../../domain/format';
import type { Decision } from '../../domain/taxman/store';
import type { SqlValue, Statement } from './types';

/** Children before parents. */
const TABLES = ['debt_contacts', 'debts', 'used_payments', 'mappings', 'decisions', 'links', 'events', 'standard_refs', 'settings', 'meta'];

interface Changes<T> {
  readonly removed: string[];
  /** New and changed entries, in the order of `next`. */
  readonly written: [string, T][];
}

function compare<T>(prev: Iterable<[string, T]>, next: Iterable<[string, T]>): Changes<T> {
  const before = new Map([...prev].map(([key, value]) => [key, JSON.stringify(value)]));
  const after = new Map(next);
  return {
    removed: [...before.keys()].filter((key) => !after.has(key)),
    written: [...after].filter(([key, value]) => before.get(key) !== JSON.stringify(value)),
  };
}

const keyed = <T>(list: readonly T[], key: (item: T) => string): [string, T][] => list.map((item) => [key(item), item]);
const usedKey = (u: UsedPayment): string => JSON.stringify([u.paymentId, u.eventId]);

const remove = (table: string, column: string, keys: readonly string[]): Statement[] =>
  keys.map((key) => ({ sql: `DELETE FROM ${table} WHERE ${column} = ?`, params: [key] }));

/** `key` lists the primary key columns. Never INSERT OR REPLACE: replacing a row deletes it first, and with it everything that cascades from it. */
function upsert(table: string, key: string, row: Readonly<Record<string, SqlValue>>): Statement {
  const columns = Object.keys(row);
  const keys = key.split(', ');
  const set = columns.filter((c) => !keys.includes(c)).map((c) => `${c} = excluded.${c}`);
  return {
    sql: `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')}) ON CONFLICT (${key}) DO UPDATE SET ${set.join(', ')}`,
    params: Object.values(row),
  };
}

const refRow = (r: StandardRef) => ({ reference: r.reference, name: r.name, archived: Number(r.archived) });

const eventRow = (e: EventItem) =>
  ({ id: e.id, reference: e.reference, name: e.name, start: e.start, due: e.due, status: e.status });

const linkRow = (l: LinkItem) => ({
  id: l.id,
  event_id: l.eventId,
  reference: l.reference,
  label: l.label,
  due: l.due,
  url: l.url,
  phone: l.phone,
  amount_cents: l.amountCents,
  locked: Number(l.lock),
  saved_at: l.savedAt,
});

const decisionRow = (eventId: string, d: Decision, position: number) => ({
  event_id: eventId,
  position,
  type: d.type,
  payment_id: 'paymentId' in d ? d.paymentId : null,
  registrant_id: 'registrantId' in d ? d.registrantId : null,
  note: 'note' in d ? d.note : null,
});

const debtRow = (d: Omit<Debt, 'contacts'>) => ({
  id: d.id,
  event_id: d.eventId,
  registrant_id: d.registrantId,
  name: d.name,
  email: d.email,
  amount_cents: d.amountCents,
  note: d.note,
  created: d.created,
});

const contactRow = (debtId: string, c: DebtContact, position: number) =>
  ({ debt_id: debtId, position, date: c.date, type: c.type });

const debtRows = (list: readonly Debt[]) => keyed(list.map(({ contacts: _, ...d }) => d), (d) => d.id);
const contactLists = (list: readonly Debt[]): [string, readonly DebtContact[]][] => list.map((d) => [d.id, d.contacts]);

/** Every statement made here goes through this. */
const wellFormed = (statements: readonly Statement[]): Statement[] =>
  statements.map(({ sql, params }) => ({
    sql,
    ...(params && { params: params.map((p) => (typeof p === 'string' ? wellFormedText(p) : p)) }),
  }));

/**
 * The statements that turn the stored `prev` into `next`, for one batch. The batch is safe to run twice: if the reply
 * to a commit is lost, the queue writes it again.
 */
export function diffStatements(prev: AppData, next: AppData): Statement[] {
  const refs = compare(keyed(prev.refs, (r) => r.reference), keyed(next.refs, (r) => r.reference));
  const events = compare(keyed(prev.events, (e) => e.id), keyed(next.events, (e) => e.id));
  const links = compare(keyed(prev.links, (l) => l.id), keyed(next.links, (l) => l.id));
  const decisions = compare(Object.entries(prev.taxman.decisions), Object.entries(next.taxman.decisions));
  const mappings = compare(Object.entries(prev.taxman.mappings), Object.entries(next.taxman.mappings));
  const used = compare(keyed(prev.used, usedKey), keyed(next.used, usedKey));

  const debts = compare(debtRows(prev.debts), debtRows(next.debts));
  const contacts = compare(contactLists(prev.debts), contactLists(next.debts));

  const removedUsed = new Set(used.removed);
  // A changed decision or contact list is deleted and written again with new positions.
  const staleLists = [...decisions.removed, ...decisions.written.map(([id]) => id)]
    .filter((id) => Object.hasOwn(prev.taxman.decisions, id));
  const debtIds = new Set(prev.debts.map((d) => d.id));
  const staleContacts = [...contacts.removed, ...contacts.written.map(([id]) => id)].filter((id) => debtIds.has(id));
  const settingsChanged = JSON.stringify(prev.settings) !== JSON.stringify(next.settings);

  return wellFormed([
    // Deletes, children first.
    ...remove('debt_contacts', 'debt_id', staleContacts),
    ...remove('debts', 'id', debts.removed),
    ...prev.used.filter((u) => removedUsed.has(usedKey(u))).map((u): Statement => ({
      sql: 'DELETE FROM used_payments WHERE payment_id = ? AND event_id = ?',
      params: [u.paymentId, u.eventId],
    })),
    ...remove('mappings', 'event_id', mappings.removed),
    ...remove('decisions', 'event_id', staleLists),
    ...remove('links', 'id', links.removed),
    ...remove('events', 'id', events.removed),
    // Inserts and updates, parents first.
    ...(!settingsChanged ? [] : next.settings
      ? [upsert('settings', 'id', { id: 1, json: JSON.stringify(next.settings) })]
      : [{ sql: 'DELETE FROM settings' }]),
    ...refs.written.map(([, r]) => upsert('standard_refs', 'reference', refRow(r))),
    ...events.written.map(([, e]) => upsert('events', 'id', eventRow(e))),
    ...links.written.map(([, l]) => upsert('links', 'id', linkRow(l))),
    ...decisions.written.flatMap(([id, list]) => list.map((d, position) => upsert('decisions', 'event_id, position', decisionRow(id, d, position)))),
    ...mappings.written.map(([id, m]) => upsert('mappings', 'event_id', { event_id: id, json: JSON.stringify(m) })),
    ...used.written.map(([, u]): Statement => ({
      sql: 'INSERT INTO used_payments (payment_id, event_id) VALUES (?, ?) ON CONFLICT DO NOTHING',
      params: [u.paymentId, u.eventId],
    })),
    ...debts.written.map(([, d]) => upsert('debts', 'id', debtRow(d))),
    ...contacts.written.flatMap(([id, list]) => list.map((c, position) => upsert('debt_contacts', 'debt_id, position', contactRow(id, c, position)))),
    // References last: until the updates above, links and events may still point to a removed one.
    ...remove('standard_refs', 'reference', refs.removed),
  ]);
}

/** Empties every table. */
export function clearStatements(): Statement[] {
  return TABLES.map((table) => ({ sql: `DELETE FROM ${table}` }));
}

/** Stores a meta value; null deletes it. */
export function metaStatement(key: string, value: string | null): Statement {
  const statement: Statement = value === null
    ? { sql: 'DELETE FROM meta WHERE key = ?', params: [key] }
    : upsert('meta', 'key', { key, value });
  return wellFormed([statement])[0]!;
}
