/** One vakioviite can have events from several years: which of them a payment belongs to, and when that is certain. */
import { compareEvents, eventTitle, type EventItem } from '../catalogue';
import type { TaxEvent } from './events';

const DIRECT_LINKS = 'Viitteellä on myös linkkejä ilman tapahtumaa – tarkista, mistä maksu on.';

/**
 * The reference's latest event that had started by the payment date (both ISO dates). A payment before the first start
 * belongs to the first event; an event without a start is the first.
 */
export function ownEvent(reference: string, date: string, all: readonly EventItem[]): EventItem | null {
  const events = all.filter((e) => e.reference === reference).sort(compareEvents);
  return events.filter((e) => e.start <= date).pop() ?? events[0] ?? null;
}

/** What tells the links of a reference apart. */
interface Links {
  readonly allEvents: readonly EventItem[];
  /** References that also have links without an event. */
  readonly directRefs: ReadonlySet<string>;
  /** The sales points of all links on each reference. */
  readonly referencePoints: ReadonlyMap<string, ReadonlySet<string>>;
}

/**
 * Why a payment with the event's reference may belong elsewhere although the event is its own, or null when nothing
 * else could claim it. In this order: the sales point is of another link (this is about the payment itself, and the
 * results show it nowhere else), an earlier event is unchecked, or the reference has links without an event.
 * `salesPoint` is null for a transfer.
 */
export function gateReason(event: TaxEvent, salesPoint: string | null, { allEvents, directRefs, referencePoints }: Links): string | null {
  const siblings = allEvents.filter((e) => e.reference === event.reference && e.id !== event.id);
  if (salesPoint !== null && !event.salesPoints.includes(salesPoint)) {
    // With one event and no other links, a payment made at the event sales point can only be for this event.
    const otherLinks = siblings.length > 0 || referencePoints.get(event.reference)?.has(salesPoint);
    if (otherLinks) return `Maksu tuli myyntipaikkaan, jota ei ole tapahtuman ${eventTitle(event, allEvents)} linkeissä.`;
  }
  const open = siblings.filter((e) => e.status === 'unchecked' && compareEvents(e, event) < 0).sort(compareEvents).pop();
  if (open) return `Samalla viitteellä on avoin tapahtuma ${eventTitle(open, allEvents)} – tarkista, kumpaan maksu kuuluu.`;
  return directRefs.has(event.reference) ? DIRECT_LINKS : null;
}
