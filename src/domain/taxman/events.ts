import { texts } from '../../texts';
import { compareEvents, eventLabel, eventTitle, type Catalogue, type EventItem, type LinkItem } from '../catalogue';

/** An event with what its own links tell. */
export interface TaxEvent extends EventItem {
  /** The name, with the dates when the reference has several events. */
  readonly title: string;
  /** Like the title, with the reference. */
  readonly label: string;
  readonly pricesCents: readonly number[];
  readonly salesPoints: readonly string[];
  readonly linkUrl: string | null;
  readonly selectable: boolean;
  readonly blockedReason: string | null;
}

function blockedReason(e: EventItem, links: readonly LinkItem[], today: string): string | null {
  if (e.status === 'checked') return null;
  if (e.due === '') return texts.taxman.blocked.noDue;
  if (links.length === 0) return texts.taxman.blocked.noLinks;
  return e.due >= today ? texts.taxman.blocked.notYet : null;
}

function buildEvent(e: EventItem, c: Catalogue, today: string): TaxEvent {
  const links = c.links.filter((l) => l.eventId === e.id).sort((a, b) => b.savedAt - a.savedAt);
  const prices = [...new Set(links.map((l) => l.amountCents))].sort((a, b) => a - b);
  const blocked = blockedReason(e, links, today);
  return {
    ...e,
    title: eventTitle(e, c.events),
    label: eventLabel(e, c.events),
    pricesCents: prices,
    salesPoints: [...new Set(links.map((l) => l.phone))].sort(),
    linkUrl: prices.length === 1 ? links[0]!.url : null,
    selectable: e.status === 'unchecked' && blocked === null,
    blockedReason: blocked,
  };
}

/** Every event, by due date (none last), then as compareEvents orders them. */
export function buildEvents(c: Catalogue, today: string): TaxEvent[] {
  return c.events.map((e) => buildEvent(e, c, today)).sort((a, b) => {
    if (a.due === b.due) return compareEvents(a, b);
    if (a.due === '') return 1;
    if (b.due === '') return -1;
    return a.due < b.due ? -1 : 1;
  });
}

export function downloadRange(selected: readonly TaxEvent[], today: string): { from: string; to: string } {
  const starts = selected.map((e) => e.start).filter((s) => s !== '').sort();
  return { from: starts[0] ?? today, to: today };
}

/** What the matching needs to know of the whole catalogue, whichever events are selected. */
export function catalogueInputs(c: Catalogue) {
  const directRefs = new Set<string>();
  const referencePoints = new Map<string, Set<string>>();
  const referenceOf = new Map(c.events.map((e) => [e.id, e.reference]));
  for (const l of c.links) {
    if (l.reference) directRefs.add(l.reference);
    const reference = l.reference ?? (l.eventId && referenceOf.get(l.eventId));
    if (reference) referencePoints.set(reference, (referencePoints.get(reference) ?? new Set<string>()).add(l.phone));
  }
  return { allEvents: c.events, knownRefs: new Set(c.refs.map((r) => r.reference)), directRefs, referencePoints };
}

/** What to download from MobilePay; `points` are the names of the sales points, at least one. */
export function reportInstruction(points: readonly string[]): string {
  const words = texts.taxman.download;
  const last = points.at(-1)!;
  return points.length === 1 ? words.report(last) : words.reports(points.slice(0, -1).join(', '), last);
}

/**
 * The sales points whose reports are needed besides `main`: those of every link on the selected references, because a
 * payment to a selected event may have come through another event's link.
 */
export function otherSalesPoints(
  selected: readonly TaxEvent[],
  referencePoints: ReadonlyMap<string, ReadonlySet<string>>,
  main: string,
): string[] {
  const points = new Set(selected.flatMap((e) => [...(referencePoints.get(e.reference) ?? [])]));
  return [...points].filter((n) => n !== '' && n !== main).sort();
}
