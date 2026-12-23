/** One vakioviite can have events from several years: which of them a payment belongs to, and when that is certain. */
import { compareEvents, eventTitle, type EventItem } from '../catalogue';

const DIRECT_LINKS = 'Viitteellä on myös linkkejä ilman tapahtumaa – tarkista, mistä maksu on.';

/**
 * The reference's latest event that had started by the payment date (both ISO dates). A payment before the first start
 * belongs to the first event; an event without a start is the first.
 */
export function ownEvent(reference: string, date: string, all: readonly EventItem[]): EventItem | null {
  const events = all.filter((e) => e.reference === reference).sort(compareEvents);
  return events.filter((e) => e.start <= date).pop() ?? events[0] ?? null;
}

/**
 * Why a payment with the event's reference may belong elsewhere although the event is its own, or null when nothing
 * else could claim it: a late payment for an earlier unchecked event looks the same, and so does one for a direct link.
 */
export function gateReason(event: EventItem, all: readonly EventItem[], directRefs: ReadonlySet<string>): string | null {
  const open = all
    .filter((e) => e.reference === event.reference && e.status === 'unchecked' && compareEvents(e, event) < 0)
    .sort(compareEvents)
    .pop();
  if (open) return `Samalla viitteellä on avoin tapahtuma ${eventTitle(open, all)} – tarkista, kumpaan maksu kuuluu.`;
  return directRefs.has(event.reference) ? DIRECT_LINKS : null;
}
