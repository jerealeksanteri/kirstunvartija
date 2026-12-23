import type { EventItem, EventStatus, LinkItem, StandardRef } from '../../domain/catalogue';
import type { AppData, UsedPayment } from '../../domain/data';
import type { ContactType, Debt, DebtContact } from '../../domain/debts';
import { parseSettings, validateSettings, type Settings } from '../../domain/settings';
import { compareRefs } from '../../domain/taxman/references';
import { parseState, type TaxmanState } from '../../domain/taxman/store';
import type { Db, Row } from './types';

// The column types are guaranteed by the STRICT tables.
const text = (row: Row, column: string): string => row[column] as string;
const textOrNull = (row: Row, column: string): string | null => row[column] as string | null;
const int = (row: Row, column: string): number => row[column] as number;

/** The errors of this file are shown on the screen, so they have no row values. The messages of JSON.parse quote the text. */
function json(row: Row, what: string): unknown {
  try {
    return JSON.parse(text(row, 'json'));
  } catch {
    throw new Error(`${what} cannot be read`);
  }
}

async function loadSettings(db: Db): Promise<Settings | null> {
  const [row] = await db.select('SELECT json FROM settings WHERE id = 1');
  if (!row) return null;
  const draft = parseSettings(json(row, 'the stored settings'));
  const settings = draft && validateSettings(draft).settings;
  if (!settings) throw new Error('the stored settings cannot be read');
  return settings;
}

/** The same JSON value, whatever the order of the keys. Only keys are compared: a value may not turn into a string. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);

function toDecision(row: Row): object {
  const raw = { type: row.type, paymentId: row.payment_id, registrantId: row.registrant_id, note: row.note };
  return Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== null));
}

/** parseState drops what it cannot read, so anything it dropped or changed is an error here. */
async function loadTaxman(db: Db): Promise<TaxmanState> {
  const decisions: Record<string, object[]> = {};
  for (const row of await db.select('SELECT * FROM decisions ORDER BY event_id, position')) {
    (decisions[text(row, 'event_id')] ??= []).push(toDecision(row));
  }
  const mappings: Record<string, unknown> = {};
  for (const row of await db.select('SELECT event_id, json FROM mappings')) {
    mappings[text(row, 'event_id')] = json(row, 'the mapping of an event');
  }
  const state = parseState({ version: 1, decisions, mappings });
  for (const [id, list] of Object.entries(decisions)) {
    if (state.decisions[id]?.length !== list.length) throw new Error('a decision of an event cannot be read');
  }
  for (const [id, mapping] of Object.entries(mappings)) {
    if (canonical(state.mappings[id]) !== canonical(mapping)) throw new Error('the mapping of an event cannot be read');
  }
  return state;
}

async function loadDebts(db: Db): Promise<Debt[]> {
  const contacts: Record<string, DebtContact[]> = {};
  for (const row of await db.select('SELECT * FROM debt_contacts ORDER BY debt_id, position')) {
    (contacts[text(row, 'debt_id')] ??= []).push({ date: text(row, 'date'), type: text(row, 'type') as ContactType });
  }
  return (await db.select('SELECT * FROM debts ORDER BY rowid')).map((r) => ({
    id: text(r, 'id'),
    eventId: text(r, 'event_id'),
    registrantId: text(r, 'registrant_id'),
    name: text(r, 'name'),
    email: text(r, 'email'),
    amountCents: int(r, 'amount_cents'),
    note: text(r, 'note'),
    created: text(r, 'created'),
    contacts: contacts[text(r, 'id')] ?? [],
  }));
}

/** Throws when a row cannot be read: losing it silently would look like it never existed. */
export async function loadAll(db: Db): Promise<AppData> {
  const refs: StandardRef[] = (await db.select('SELECT * FROM standard_refs'))
    .map((r) => ({ reference: text(r, 'reference'), name: text(r, 'name'), archived: r.archived === 1 }))
    .sort((a, b) => compareRefs(a.reference, b.reference));
  const events: EventItem[] = (await db.select('SELECT * FROM events ORDER BY rowid')).map((r) => ({
    id: text(r, 'id'),
    reference: text(r, 'reference'),
    name: text(r, 'name'),
    start: text(r, 'start'),
    due: text(r, 'due'),
    status: text(r, 'status') as EventStatus,
  }));
  const links: LinkItem[] = (await db.select('SELECT * FROM links ORDER BY saved_at DESC, rowid')).map((r) => ({
    id: text(r, 'id'),
    eventId: textOrNull(r, 'event_id'),
    reference: textOrNull(r, 'reference'),
    label: text(r, 'label'),
    due: text(r, 'due'),
    url: text(r, 'url'),
    phone: text(r, 'phone'),
    amountCents: int(r, 'amount_cents'),
    lock: r.locked === 1,
    savedAt: int(r, 'saved_at'),
  }));
  const used: UsedPayment[] = (await db.select('SELECT * FROM used_payments ORDER BY rowid'))
    .map((r) => ({ paymentId: text(r, 'payment_id'), eventId: text(r, 'event_id') }));
  return { settings: await loadSettings(db), refs, events, links, taxman: await loadTaxman(db), used, debts: await loadDebts(db) };
}

export async function readMeta(db: Db, key: string): Promise<string | null> {
  const [row] = await db.select('SELECT value FROM meta WHERE key = ?', [key]);
  return row ? text(row, 'value') : null;
}
