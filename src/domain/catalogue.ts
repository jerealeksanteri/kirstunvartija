/** Standard references, events and payment links: what the treasurer keeps from year to year. */

import type { AppData } from './data';
import { formatDate, isIsoDate } from './format';
import { checkReference, normaliseReference } from './reference';
import { compareRefs, normaliseRef } from './taxman/references';
import { decisionCount } from './taxman/store';

export type EventStatus = 'unchecked' | 'checked';

export interface StandardRef {
  readonly reference: string;
  readonly name: string;
  readonly archived: boolean;
}

export interface EventItem {
  readonly id: string;
  readonly reference: string;
  readonly name: string;
  readonly start: string;
  readonly due: string;
  readonly status: EventStatus;
}

/** At most one of eventId and reference is set. */
export interface LinkItem {
  readonly id: string;
  readonly eventId: string | null;
  readonly reference: string | null;
  readonly label: string;
  readonly due: string;
  readonly url: string;
  readonly phone: string;
  readonly amountCents: number;
  readonly lock: boolean;
  readonly savedAt: number;
}

export interface Catalogue {
  readonly refs: readonly StandardRef[];
  readonly events: readonly EventItem[];
  readonly links: readonly LinkItem[];
}

/** The changed data, or why nothing changed: at most one error text per field. */
export type Outcome<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly errors: Readonly<Record<string, string>> };

const NO_REFERENCE = 'Anna vakioviite.';

const hasDirectLinks = (d: Catalogue, reference: string): boolean => d.links.some((l) => l.reference === reference);
const inUse = (d: Catalogue, reference: string): boolean =>
  d.events.some((e) => e.reference === reference) || hasDirectLinks(d, reference);

/** The number as it is stored: valid, without spaces and leading zeros. */
function storedReference(raw: string): { value: string; error: string | null } {
  const typed = checkReference(raw);
  if (!typed.ok) return { value: '', error: typed.error };
  if (!typed.value) return { value: '', error: NO_REFERENCE };
  const value = normaliseRef(typed.value);
  if (!value) return { value, error: NO_REFERENCE }; // only zeros
  const stripped = checkReference(value);
  return { value, error: stripped.ok ? null : stripped.error };
}

/** Adds a standard reference (`original` null) or changes the one numbered `original`, and gives its number as stored. */
export function saveRef<T extends Catalogue>(
  d: T,
  input: { original: string | null; reference: string; name: string },
): Outcome<T> & { readonly reference?: string } {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  const old = d.refs.find((r) => r.reference === input.original);
  // An unchanged number is not checked again: a migrated one may fail, and in use it could not be corrected either.
  const unchanged = old && normaliseReference(input.reference).replace(/^0+/, '') === old.reference;
  const { value: reference, error } = unchanged
    ? { value: old.reference, error: null }
    : storedReference(input.reference);

  if (error) errors.reference = error;
  else if (d.refs.some((r) => r !== old && r.reference === reference)) errors.reference = 'Vakioviite on jo luettelossa.';
  else if (old && old.reference !== reference && inUse(d, old.reference)) {
    errors.reference = 'Numeroa ei voi muuttaa, kun viitteellä on tapahtumia tai linkkejä.';
  }
  if (!name) errors.name = 'Anna vakioviitteelle nimi.';
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const saved: StandardRef = { reference, name, archived: old?.archived ?? false };
  const refs = old ? d.refs.map((r) => (r === old ? saved : r)) : [...d.refs, saved];
  return { ok: true, reference, data: { ...d, refs } };
}

/** Error text when the start date is after the due date, otherwise null. */
export function checkStart(start: string, due: string): string | null {
  return start && due && start > due ? 'Aloituspäivä ei voi olla eräpäivän jälkeen.' : null;
}

/** Only an unused reference can be deleted; the others can be archived. */
export function deleteRef<T extends Catalogue>(d: T, reference: string): Outcome<T> {
  if (inUse(d, reference)) {
    const error = 'Vakioviitettä ei voi poistaa, kun sillä on tapahtumia tai linkkejä. Arkistoi se.';
    return { ok: false, errors: { reference: error } };
  }
  return { ok: true, data: { ...d, refs: d.refs.filter((r) => r.reference !== reference) } };
}

export function setArchived<T extends Catalogue>(d: T, reference: string, archived: boolean): T {
  return { ...d, refs: d.refs.map((r) => (r.reference === reference ? { ...r, archived } : r)) };
}

/**
 * Adds an event (`id` null) or changes one, and gives its id. With `attachLinks`, the first event of a reference takes
 * over the links that were directly under it.
 */
export function saveEvent<T extends Catalogue>(
  d: T,
  input: {
    id: string | null;
    reference: string;
    name: string;
    start: string;
    due: string;
    attachLinks: boolean;
  },
  newId: () => string,
): Outcome<T> & { readonly id?: string } {
  const errors: Record<string, string> = {};
  const { reference, start, due } = input;
  const name = input.name.trim();
  const old = d.events.find((e) => e.id === input.id);
  const siblings = d.events.filter((e) => e !== old && e.reference === reference);

  if (!d.refs.some((r) => r.reference === reference)) errors.reference = NO_REFERENCE;
  else if (old && old.reference !== reference && d.links.some((l) => l.eventId === old.id)) {
    errors.reference = 'Viitettä ei voi vaihtaa, kun tapahtumalla on linkkejä.';
  }
  if (!name) errors.name = 'Anna tapahtumalle nimi.';
  if (due && !isIsoDate(due)) errors.due = 'Tarkista eräpäivä.';
  const order = checkStart(start, errors.due ? '' : due);
  if (!isIsoDate(start)) errors.start = 'Anna aloituspäivä.';
  else if (order) errors.start = order;
  else if (siblings.some((e) => e.start === start)) {
    errors.start = 'Samalla vakioviitteellä on jo tapahtuma, joka alkaa samana päivänä.';
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const id = old?.id ?? newId();
  const saved: EventItem = { id, reference, name, start, due, status: old?.status ?? 'unchecked' };
  const events = old ? d.events.map((e) => (e === old ? saved : e)) : [...d.events, saved];
  const attach = input.attachLinks && !old && siblings.length === 0;
  const links = !attach
    ? d.links
    : d.links.map((l) =>
        l.reference === reference
          ? { ...l, eventId: id, reference: null, due: '', label: l.label === name ? '' : l.label }
          : l,
      );
  return { ok: true, id, data: { ...d, events, links } };
}

/** How many direct links the first event of the reference could take over; 0 when it already has events. */
export function attachableLinks(d: Catalogue, reference: string): number {
  if (d.events.some((e) => e.reference === reference)) return 0;
  return d.links.filter((l) => l.reference !== null && l.reference === reference).length;
}

/**
 * Saves an event and, when `newRef` is given, first the standard reference it goes under: both or neither. The errors
 * of the new reference are `newReference` and `newName`.
 */
export function saveEventWithRef<T extends Catalogue>(
  d: T,
  newRef: { reference: string; name: string } | null,
  input: Parameters<typeof saveEvent>[1],
  newId: () => string,
): Outcome<T> & { readonly id?: string } {
  if (!newRef) return saveEvent(d, input, newId);
  const added = saveRef(d, { original: null, ...newRef });
  const saved = saveEvent(added.ok ? added.data : d, { ...input, reference: added.reference ?? '' }, newId);
  if (added.ok) return saved;

  const errors: Record<string, string> = {};
  if (added.errors.reference) errors.newReference = added.errors.reference;
  if (added.errors.name) errors.newName = added.errors.name;
  // The event has no reference only because the new one could not be added.
  const { reference: _none, ...others } = saved.ok ? {} : saved.errors;
  return { ok: false, errors: { ...errors, ...others } };
}

/** Removes the event and everything that belongs to it, as the database cascade does. */
export function deleteEvent(d: AppData, id: string): AppData {
  const { [id]: _decisions, ...decisions } = d.taxman.decisions;
  const { [id]: _mapping, ...mappings } = d.taxman.mappings;
  return {
    ...d,
    events: d.events.filter((e) => e.id !== id),
    links: d.links.filter((l) => l.eventId !== id),
    taxman: { ...d.taxman, decisions, mappings },
    used: d.used.filter((u) => u.eventId !== id),
    debts: d.debts.filter((c) => c.eventId !== id),
  };
}

/** What deleting the event would take with it, for the confirmation. */
export function deletionCounts(d: AppData, id: string): { links: number; decisions: number; used: number; debts: number; mapping: boolean } {
  return {
    links: d.links.filter((l) => l.eventId === id).length,
    decisions: decisionCount(d.taxman, id),
    used: d.used.filter((u) => u.eventId === id).length,
    debts: d.debts.filter((c) => c.eventId === id).length,
    mapping: Object.hasOwn(d.taxman.mappings, id),
  };
}

const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** By reference, then start (a missing one first), then id. */
export function compareEvents(a: EventItem, b: EventItem): number {
  return compareRefs(a.reference, b.reference) || compareText(a.start, b.start) || compareText(a.id, b.id);
}

/** The event's dates as far as they are known, or ''. */
export function eventSpan(e: EventItem): string {
  const start = formatDate(e.start);
  const due = formatDate(e.due);
  if (start && due) return `${start}–${due}`;
  if (start) return `alkaen ${start}`;
  return due ? `eräpäivä ${due}` : '';
}

/** The dates that tell the event apart from others on its reference, or '' when there is no need or no date. */
function distinction(e: EventItem, all: readonly EventItem[]): string {
  return all.some((o) => o.id !== e.id && o.reference === e.reference) ? eventSpan(e) : '';
}

export function eventTitle(e: EventItem, all: readonly EventItem[]): string {
  const span = distinction(e, all);
  return span ? `${e.name} (${span})` : e.name;
}

export function eventLabel(e: EventItem, all: readonly EventItem[]): string {
  const span = distinction(e, all);
  return `${e.name} (viite ${e.reference}${span ? `, ${span}` : ''})`;
}
