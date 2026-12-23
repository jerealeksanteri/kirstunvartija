/** Payment links and their targets: an event, a standard reference without events, or neither. */

import { texts } from '../texts';
import { compareEvents, eventSpan, type Catalogue, type EventItem, type EventStatus, type LinkItem } from './catalogue';
import type { Payment } from './payment';
import { compareRefs } from './taxman/references';

export type LinkTarget =
  | { readonly kind: 'event'; readonly eventId: string }
  | { readonly kind: 'reference'; readonly reference: string }
  | { readonly kind: 'none' };

export interface TargetOption {
  readonly value: string;
  readonly target: LinkTarget;
  readonly label: string;
}

export interface TargetGroup {
  readonly label: string;
  readonly options: readonly TargetOption[];
}

export function targetKey(t: LinkTarget): string {
  if (t.kind === 'event') return `event:${t.eventId}`;
  return t.kind === 'reference' ? `reference:${t.reference}` : 'none';
}

export function targetOf(l: LinkItem): LinkTarget {
  if (l.eventId) return { kind: 'event', eventId: l.eventId };
  return l.reference ? { kind: 'reference', reference: l.reference } : { kind: 'none' };
}

const option = (target: LinkTarget, label: string): TargetOption => ({ value: targetKey(target), target, label });

/**
 * The choices by standard reference. Checked events, archived references and the direct choice of a reference with
 * events are listed only when they are the `current` target.
 */
export function targetGroups(c: Catalogue, current: LinkTarget | null): TargetGroup[] {
  const words = texts.links.targets;
  const currentKey = current && targetKey(current);
  const groups: TargetGroup[] = [];
  for (const ref of [...c.refs].sort((a, b) => compareRefs(a.reference, b.reference))) {
    const events = c.events.filter((e) => e.reference === ref.reference).sort((a, b) => compareEvents(b, a));
    const labelled = (name: string) => (ref.archived ? texts.references.archived(name) : name);
    const options: TargetOption[] = [];
    for (const e of events) {
      const target: LinkTarget = { kind: 'event', eventId: e.id };
      if ((ref.archived || e.status === 'checked') && targetKey(target) !== currentKey) continue;
      const name = [e.name, eventSpan(e)].filter(Boolean).join(' · ');
      options.push(option(target, labelled(e.status === 'checked' ? words.checked(name) : name)));
    }
    const direct: LinkTarget = { kind: 'reference', reference: ref.reference };
    if ((!ref.archived && events.length === 0) || targetKey(direct) === currentKey) {
      options.push(option(direct, labelled(words.noEvent)));
    }
    if (options.length > 0) groups.push({ label: `${ref.reference} · ${ref.name}`, options });
  }
  groups.push({ label: words.others, options: [option({ kind: 'none' }, words.noReference)] });
  return groups;
}

const eventOf = (c: Catalogue, id: string | null): EventItem | undefined => c.events.find((e) => e.id === id);

/** False when the target's event or reference is gone; a link to it would break the database's foreign key. */
function targetExists(c: Catalogue, t: LinkTarget): boolean {
  if (t.kind === 'event') return eventOf(c, t.eventId) !== undefined;
  return t.kind === 'none' || c.refs.some((r) => r.reference === t.reference);
}

/** What the payment instruction needs. `typed` is used only without an event. */
export function targetFields(
  c: Catalogue,
  t: LinkTarget,
  typed: { name: string; due: string },
): { event: string; due: string; reference: string } {
  const event = t.kind === 'event' ? eventOf(c, t.eventId) : undefined;
  if (event) return { event: event.name, due: event.due, reference: event.reference };
  return { event: typed.name, due: typed.due, reference: t.kind === 'reference' ? t.reference : '' };
}

/** The reference and the event's dates as far as they are known, or ''. */
export function targetInfo(c: Catalogue, t: LinkTarget | null): string {
  if (t?.kind === 'reference') return texts.links.targets.reference(t.reference);
  const event = t?.kind === 'event' ? eventOf(c, t.eventId) : undefined;
  return event ? [texts.links.targets.reference(event.reference), eventSpan(event)].filter(Boolean).join(' · ') : '';
}

const refName = (c: Catalogue, t: LinkTarget | null): string =>
  (t?.kind === 'reference' && c.refs.find((r) => r.reference === t.reference)?.name) || '';

/** The name field after the target has changed: a reference offers its own name. */
export function targetName(c: Catalogue, previous: LinkTarget | null, next: LinkTarget, typed: string): string {
  return refName(c, next) || (typed === refName(c, previous) ? '' : typed);
}

/** The link among `links` that is the same one: the same target and url, and without an event also the same name and due date. */
export function findSameLink(
  links: readonly LinkItem[],
  t: LinkTarget,
  { url, label, due }: { readonly url: string; readonly label: string; readonly due: string },
): LinkItem | undefined {
  // An event has its own name and due date, so its links are the same when the url is.
  return links.find(
    (l) => targetKey(targetOf(l)) === targetKey(t) && l.url === url && (t.kind === 'event' || (l.label === label && l.due === due)),
  );
}

/** Saves a link at the front; saving the same link again keeps its id. */
export function saveLink<T extends Catalogue>(
  d: T,
  t: LinkTarget,
  p: Payment,
  now: number,
  newId: () => string,
): { readonly ok: true; readonly data: T; readonly existed: boolean } | { readonly ok: false; readonly error: string } {
  if (!targetExists(d, t)) return { ok: false, error: texts.links.errors.target };
  const existing = findSameLink(d.links, t, { url: p.url, label: p.event, due: p.due });
  if (!existing && t.kind === 'reference' && d.events.some((e) => e.reference === t.reference)) {
    return { ok: false, error: texts.links.errors.referenceHasEvents };
  }
  const saved: LinkItem = {
    id: existing?.id ?? newId(),
    eventId: t.kind === 'event' ? t.eventId : null,
    reference: t.kind === 'reference' ? t.reference : null,
    // The label an event link already has is an old name kept by the migration.
    ...(t.kind === 'event' ? { label: existing?.label ?? '', due: '' } : { label: p.event, due: p.due }),
    url: p.url,
    phone: p.phone,
    amountCents: Math.round(p.amount * 100),
    lock: p.lock,
    savedAt: now,
  };
  const links = [saved, ...d.links.filter((l) => l !== existing)];
  return { ok: true, existed: existing !== undefined, data: { ...d, links } };
}

export function deleteLink<T extends Catalogue>(d: T, id: string): T {
  return { ...d, links: d.links.filter((l) => l.id !== id) };
}

/** Puts a deleted link back; null when its event or reference is gone. */
export function restoreLink<T extends Catalogue>(d: T, l: LinkItem): T | null {
  if (!targetExists(d, targetOf(l))) return null;
  return d.links.some((other) => other.id === l.id) ? d : { ...d, links: [...d.links, l] };
}

export interface LinkRow {
  readonly link: LinkItem;
  readonly name: string;
  /** A name an event's link had before the event, kept by the migration; otherwise ''. */
  readonly oldName: string;
  readonly start: string;
  readonly due: string;
  readonly reference: string;
  readonly status: EventStatus;
}

/** The saved links as they are listed, newest first. */
export function linkRows(c: Catalogue): LinkRow[] {
  const row = (link: LinkItem): LinkRow => {
    const event = eventOf(c, link.eventId);
    if (event) {
      const { name, start, due, reference, status } = event;
      return { link, name, oldName: link.label, start, due, reference, status };
    }
    const { label, due, reference } = link;
    return { link, name: label, oldName: '', start: '', due, reference: reference ?? '', status: 'unchecked' };
  };
  return [...c.links].sort((a, b) => b.savedAt - a.savedAt).map(row);
}
