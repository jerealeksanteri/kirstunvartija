/** The catalogue in the file that moves everything to the next treasurer. The file is someone else's data: every value is checked. */

import { checkStart, type Catalogue, type EventItem, type LinkItem, type StandardRef } from './catalogue';
import { isIsoDate, plural, wellFormedText } from './format';
import { findSameLink, targetOf } from './links';
import { isValidPhone } from './payment';
import { normaliseReference } from './reference';
import { SETTINGS_FILE_APP, SETTINGS_FILE_VERSION } from './settings';

/** The first version with vakioviitteet, events and links. */
const CATALOGUE_VERSION = 4;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

function versionOf(file: unknown): number {
  return isObj(file) && typeof file.version === 'number' ? file.version : 0;
}

/** True when a later version of the app wrote the file, so this one may not understand it. */
export function isNewerFile(file: unknown): boolean {
  return isObj(file) && file.app === SETTINGS_FILE_APP && versionOf(file) > SETTINGS_FILE_VERSION;
}

/* ---------- Values: each gives null when the value cannot be used ---------- */

const text = (x: unknown): string | null => (typeof x === 'string' ? wellFormedText(x).trim() : null);

/** Not a name that every object has, because decisions and mappings are kept in objects by event id. */
function idOf(x: unknown): string | null {
  const id = typeof x === 'string' ? wellFormedText(x) : '';
  return id === '' || id in {} ? null : id;
}

/** The check digit is not required: a reference moved from the old version may have a wrong one. */
function referenceOf(x: unknown): string | null {
  const typed = typeof x === 'string' ? normaliseReference(x) : '';
  const reference = /^\d+$/.test(typed) ? typed.replace(/^0+/, '') : '';
  return reference !== '' && reference.length <= 20 ? reference : null;
}

const isSafeInteger = (x: unknown): x is number => Number.isSafeInteger(x);

const isDateOrEmpty = (x: unknown): x is string => x === '' || (typeof x === 'string' && isIsoDate(x));

/** Only MobilePay's own https addresses, written so that every program reads the same host in them. */
function isMobilePayUrl(x: unknown): x is string {
  const host = typeof x === 'string' && /^https:\/\/([a-z0-9.-]+)(?:[/?#][\x21-\x7e]*)?$/i.exec(x)?.[1];
  if (!host) return false;
  try {
    const { protocol, hostname } = new URL(x);
    return protocol === 'https:' && hostname === host.toLowerCase() && /(?:^|\.)mobilepay\.fi$/.test(hostname);
  } catch {
    return false;
  }
}

/** A plain number of euros as cents; null for anything else, also for a part of a cent. */
function centsOf(euros: string): number | null {
  const m = /^(\d+)(?:\.(\d{1,2})0*)?$/.exec(euros);
  return m && Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}

/** False when the address asks for another number or amount than the row shows. It may leave them out, but not repeat them. */
function agreesWithUrl(url: string, phone: string, amountCents: number): boolean {
  const params = [...new URL(url).searchParams];
  const agrees = (name: string, same: (value: string) => boolean): boolean => {
    const values = params.filter(([key]) => key.toLowerCase() === name).map(([, value]) => value);
    return values.length === 0 || (values.length === 1 && same(values[0]!));
  };
  return agrees('phone', (v) => v === phone) && agrees('amount', (v) => centsOf(v) === amountCents);
}

/* ---------- Rows ---------- */

function parseRef(row: Record<string, unknown>, refs: ReadonlyMap<string, StandardRef>): StandardRef | null {
  const reference = referenceOf(row.reference);
  const name = text(row.name);
  if (!reference || refs.has(reference) || !name || typeof row.archived !== 'boolean') return null;
  return { reference, name, archived: row.archived };
}

/** A reference and a start: no two events have the same. */
const startKey = (e: EventItem): string => `${e.reference} ${e.start}`;

function parseEvent(
  row: Record<string, unknown>,
  refs: ReadonlyMap<string, StandardRef>,
  events: ReadonlyMap<string, EventItem>,
): EventItem | null {
  const id = idOf(row.id);
  const reference = referenceOf(row.reference);
  const name = text(row.name);
  const { start, due, status } = row;
  if (!id || events.has(id) || !reference || !refs.has(reference) || !name) return null;
  if (!isDateOrEmpty(start) || !isDateOrEmpty(due) || checkStart(start, due)) return null;
  // Only an event moved from the old version can lack its start, and it has a due date.
  if (start === '' && due === '') return null;
  if (status !== 'unchecked' && status !== 'checked') return null;
  const event: EventItem = { id, reference, name, start, due, status };
  return [...events.values()].some((e) => startKey(e) === startKey(event)) ? null : event;
}

function parseLink(
  row: Record<string, unknown>,
  refs: ReadonlyMap<string, StandardRef>,
  events: ReadonlyMap<string, EventItem>,
  links: ReadonlyMap<string, LinkItem>,
): LinkItem | null {
  const id = idOf(row.id);
  if (!id || links.has(id)) return null;

  const eventId = row.eventId === null ? null : idOf(row.eventId);
  const reference = row.reference === null ? null : referenceOf(row.reference);
  if (row.eventId !== null && (!eventId || !events.has(eventId) || reference)) return null;
  if (row.reference !== null && (!reference || !refs.has(reference))) return null;

  const label = text(row.label);
  const { due, url, phone, amountCents, lock, savedAt } = row;
  if (label === null || !isDateOrEmpty(due) || !isMobilePayUrl(url)) return null;
  if (typeof phone !== 'string' || !isValidPhone(phone)) return null;
  if (!isSafeInteger(amountCents) || amountCents <= 0 || !isSafeInteger(savedAt) || savedAt < 0) return null;
  if (typeof lock !== 'boolean' || !agreesWithUrl(url, phone, amountCents)) return null;
  // An event has its own due date.
  return { id, eventId, reference, label, due: eventId ? '' : due, url, phone, amountCents, lock, savedAt };
}

/** Reads the vakioviitteet, events and links; null when the file is of a version that has only settings. */
export function parseCatalogue(file: unknown): { readonly catalogue: Catalogue; readonly invalid: number } | null {
  if (!isObj(file) || versionOf(file) < CATALOGUE_VERSION) return null;
  let invalid = 0;
  /** The rows that can be used, by key. The others are counted; a list that is something else counts as one row. */
  const read = <T>(
    list: unknown,
    parse: (row: Record<string, unknown>, seen: ReadonlyMap<string, T>) => T | null,
    key: (item: T) => string,
  ): ReadonlyMap<string, T> => {
    const items = new Map<string, T>();
    for (const row of Array.isArray(list) ? (list as unknown[]) : [null]) {
      const item = isObj(row) ? parse(row, items) : null;
      if (item) items.set(key(item), item);
      else invalid++;
    }
    return items;
  };
  const refs = read<StandardRef>(file.standardRefs, parseRef, (r) => r.reference);
  const events = read<EventItem>(file.events, (row, seen) => parseEvent(row, refs, seen), (e) => e.id);
  const links = read<LinkItem>(file.links, (row, seen) => parseLink(row, refs, events, seen), (l) => l.id);
  return { catalogue: { refs: [...refs.values()], events: [...events.values()], links: [...links.values()] }, invalid };
}

/* ---------- Merging ---------- */

export interface MergeReport {
  readonly refs: number;
  readonly events: number;
  readonly links: number;
  /** Rows of the file that were already here, of all three kinds. */
  readonly existing: number;
}

/** Adds what is new in the file. What is already here never changes; new links of an event that is here go to it. */
export function mergeCatalogue<T extends Catalogue>(d: T, file: Catalogue): { readonly data: T; readonly report: MergeReport } {
  const hereRefs = new Set(d.refs.map((r) => r.reference));
  const refs = file.refs.filter((r) => !hereRefs.has(r.reference));

  const hereIds = new Set(d.events.map((e) => e.id));
  const hereStarts = new Map(d.events.map((e) => [startKey(e), e.id]));
  /** The id here of each event of the file. */
  const eventIds = new Map(file.events.map((e) => [e.id, hereIds.has(e.id) ? e.id : (hereStarts.get(startKey(e)) ?? e.id)]));
  const events = file.events.filter((e) => !hereIds.has(eventIds.get(e.id)!));

  const hereLinks = new Set(d.links.map((l) => l.id));
  const links = file.links
    .map((l): LinkItem => (l.eventId === null ? l : { ...l, eventId: eventIds.get(l.eventId) ?? l.eventId }))
    // Compared only with the links here: two links of the file may differ by nothing but an old name.
    .filter((l) => !hereLinks.has(l.id) && !findSameLink(d.links, targetOf(l), l));

  const added = refs.length + events.length + links.length;
  const existing = file.refs.length + file.events.length + file.links.length - added;
  return {
    data: { ...d, refs: [...d.refs, ...refs], events: [...d.events, ...events], links: [...d.links, ...links] },
    report: { refs: refs.length, events: events.length, links: links.length, existing },
  };
}

/** What the treasurer is told after the import. */
export function importMessage(r: MergeReport, invalid: number): string {
  const refs = plural(r.refs, 'vakioviite', 'vakioviitettä');
  const events = plural(r.events, 'tapahtuma', 'tapahtumaa');
  const links = plural(r.links, 'linkki', 'linkkiä');
  const left = invalid > 0 ? ` ${plural(invalid, 'virheellinen rivi', 'virheellistä riviä')} jätettiin pois.` : '';
  return `Lisättiin ${refs}, ${events} ja ${links}. ${r.existing} oli jo olemassa.${left}`;
}
