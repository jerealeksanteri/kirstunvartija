/** Turns what the old version kept in localStorage into AppData. What cannot be moved is counted, never just dropped. */

import type { EventItem, LinkItem, StandardRef } from '../catalogue';
import type { AppData } from '../data';
import { isIsoDate } from '../format';
import { parseSettings, validateSettings, type Settings } from '../settings';
import { compareRefs, groupEvents } from '../taxman/events';
import type { FormMapping } from '../taxman/mapping';
import { normaliseRef } from '../taxman/references';
import { parseState, type Decision, type TaxmanState } from '../taxman/store';
import { normaliseSavedLink, type SavedLink } from './saved-link';

/** The key exists, but its text is not JSON. */
export const UNREADABLE: unique symbol = Symbol('unreadable');

/** Parsed values; undefined = the key does not exist. */
export interface LegacyRaw {
  readonly settings: unknown;
  readonly links: unknown;
  readonly taxman: unknown;
}

export interface MigrationReport {
  readonly refs: number;
  readonly events: number;
  readonly links: number;
  /** Every old row left out: links, decisions, mappings. */
  readonly skipped: number;
  /** Their vakioviitteet, digits only, unique, in compareRefs order. */
  readonly skippedRefs: readonly string[];
  /** Those of `skipped` that have no readable reference. */
  readonly skippedUnnamed: number;
  readonly settingsLost: boolean;
}

export function hasLegacy(raw: LegacyRaw): boolean {
  return raw.settings !== undefined || raw.links !== undefined || raw.taxman !== undefined;
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** The reference when it can be named to the treasurer, otherwise ''. Nothing but digits gets through. */
function readableRef(raw: unknown): string {
  const ref = typeof raw === 'string' ? normaliseRef(raw) : '';
  return ref.length <= 20 ? ref : '';
}

class Skipped {
  count = 0;
  unnamed = 0;
  readonly refs = new Set<string>();

  add(reference: unknown, rows = 1): void {
    if (rows === 0) return;
    this.count += rows;
    const ref = readableRef(reference);
    if (ref) this.refs.add(ref);
    else this.unnamed += rows;
  }
}

interface OldLinks {
  readonly links: readonly SavedLink[];
  /** The references of all the rows, damaged ones included. */
  readonly known: ReadonlySet<string>;
  /** False when some row left out could have had any reference. */
  readonly allNamed: boolean;
}

function readLinks(raw: unknown, newId: () => string, skipped: Skipped): OldLinks {
  const links: SavedLink[] = [];
  const known = new Set<string>();
  if (raw === undefined) return { links, known, allNamed: true };
  if (!Array.isArray(raw)) {
    skipped.add('');
    return { links, known, allNamed: false };
  }
  const unnamedBefore = skipped.unnamed;
  for (const item of raw as unknown[]) {
    const reference = isObj(item) ? item.reference : undefined;
    if (typeof reference === 'string') known.add(normaliseRef(reference));
    const link = normaliseSavedLink(item, newId)?.link;
    if (!link || !Number.isSafeInteger(Math.round(link.amount * 100))) {
      skipped.add(reference);
      continue;
    }
    const savedAt = Math.trunc(link.savedAt);
    links.push({
      ...link,
      savedAt: Number.isSafeInteger(savedAt) ? savedAt : 0,
      // A save time outside the calendar gives a start that is no date.
      start: isIsoDate(link.start) ? link.start : '',
    });
  }
  return { links, known, allNamed: skipped.unnamed === unnamedBefore };
}

/** A new id that is not among `used`, and now is. */
function freshId(used: Set<string>, newId: () => string, wanted = ''): string {
  let id = wanted || newId();
  while (used.has(id)) id = newId();
  used.add(id);
  return id;
}

/**
 * A reference whose links have a due date becomes one event; the links of the others stay directly under it. The names,
 * dates and statuses are those the old version showed.
 */
function buildCatalogue(old: readonly SavedLink[], newId: () => string) {
  const refs: StandardRef[] = [];
  const events: EventItem[] = [];
  const eventOfRef = new Map<string, EventItem>();
  const eventIds = new Set<string>();
  // `today` only decides what can be checked, which is not used here.
  for (const group of groupEvents(old, '').events) {
    const { reference, name, start, due, status } = group;
    refs.push({ reference, name, archived: false });
    if (due === '') continue;
    const event: EventItem = { id: freshId(eventIds, newId), reference, name, start, due, status };
    events.push(event);
    eventOfRef.set(reference, event);
  }
  refs.sort((a, b) => compareRefs(a.reference, b.reference));

  const linkIds = new Set<string>();
  const links = old.map((l): LinkItem => {
    const reference = normaliseRef(l.reference);
    const event = eventOfRef.get(reference);
    const ownName = l.event.trim();
    return {
      id: freshId(linkIds, newId, l.id),
      eventId: event?.id ?? null,
      reference: event ? null : reference || null,
      // Under an event only a name that differs from the event's is kept.
      label: !event ? l.event : ownName === event.name ? '' : ownName,
      due: event ? '' : l.due,
      url: l.url,
      phone: l.phone,
      amountCents: Math.round(l.amount * 100),
      lock: l.lock,
      savedAt: l.savedAt,
    };
  });
  links.sort((a, b) => b.savedAt - a.savedAt);
  return { refs, events, links, eventOfRef };
}

/** Moves the decisions and mappings under the events, which were kept by reference. */
function readTaxman(
  raw: unknown,
  old: OldLinks,
  eventOfRef: ReadonlyMap<string, EventItem>,
  skipped: Skipped,
): TaxmanState {
  const decisions: Record<string, Decision[]> = {};
  const mappings: Record<string, FormMapping> = {};
  const state: TaxmanState = { version: 1, decisions, mappings };
  if (raw === undefined) return state;
  if (!isObj(raw) || raw.version !== 1) {
    skipped.add('');
    return state;
  }
  const parsed = parseState(raw);

  /** The entries of one of the two records; a record that is something else counts as one lost row. */
  const entries = (record: unknown): [string, unknown][] => {
    if (isObj(record)) return Object.entries(record);
    if (record !== undefined) skipped.add('');
    return [];
  };
  /** The event of the key's reference. Without one the rows are lost, except those today's app would remove too. */
  const eventFor = (key: string, rows: number): EventItem | undefined => {
    const reference = normaliseRef(key);
    const event = eventOfRef.get(reference);
    if (!event && (old.known.has(reference) || !old.allNamed)) skipped.add(key, rows);
    return event;
  };

  for (const [key, list] of entries(raw.decisions)) {
    const kept = (Object.hasOwn(parsed.decisions, key) && parsed.decisions[key]) || [];
    // parseState drops what it cannot read without a word.
    skipped.add(key, Array.isArray(list) ? list.length - kept.length : 1);
    if (kept.length === 0) continue;
    const event = eventFor(key, kept.length);
    if (event) (decisions[event.id] ??= []).push(...kept);
  }
  for (const [key] of entries(raw.mappings)) {
    const mapping = Object.hasOwn(parsed.mappings, key) ? parsed.mappings[key] : undefined;
    if (!mapping) {
      skipped.add(key);
      continue;
    }
    const event = eventFor(key, 1);
    if (!event) continue;
    if (mappings[event.id]) skipped.add(key);
    else mappings[event.id] = mapping;
  }
  return state;
}

function readSettings(raw: unknown): Settings | null {
  const draft = parseSettings(raw);
  return draft && validateSettings(draft).settings;
}

export function migrateLegacy(raw: LegacyRaw, newId: () => string): { data: AppData; report: MigrationReport } {
  const skipped = new Skipped();
  const settings = raw.settings === undefined ? null : readSettings(raw.settings);
  const old = readLinks(raw.links, newId, skipped);
  const { refs, events, links, eventOfRef } = buildCatalogue(old.links, newId);
  const taxman = readTaxman(raw.taxman, old, eventOfRef, skipped);
  return {
    data: { settings, refs, events, links, taxman, used: [] },
    report: {
      refs: refs.length,
      events: events.length,
      links: links.length,
      skipped: skipped.count,
      skippedRefs: [...skipped.refs].sort(compareRefs),
      skippedUnnamed: skipped.unnamed,
      settingsLost: raw.settings !== undefined && settings === null,
    },
  };
}

/** What the treasurer is told after the move. */
export function migrationNotice(r: MigrationReport): string {
  const parts = [
    `Tiedot siirrettiin: ${r.refs} vakioviitettä, ${r.events} tapahtumaa ja ${r.links} linkkiä. Tarkista ne Vakioviitteissä.`,
  ];
  if (r.skipped > 0) {
    parts.push(`${r.skipped} vanhaa tietoa ei voitu siirtää.`);
    if (r.skippedRefs.length > 0) parts.push(`Tarkista vakioviitteet: ${r.skippedRefs.join(', ')}.`);
    if (r.skippedUnnamed > 0) parts.push(`Vakioviite ei selviä tiedoista: ${r.skippedUnnamed} kpl.`);
  }
  if (r.settingsLost) parts.push('Vanhoja asetuksia ei voitu lukea. Anna ne uudelleen.');
  return parts.join(' ');
}
