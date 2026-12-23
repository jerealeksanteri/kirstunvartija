/** Checking an event and opening it again: its status, decisions and used payments change together, in one save. */
import type { EventItem, EventStatus } from '../catalogue';
import type { AppData, UsedPayment } from '../data';
import { clearDecisions, type TaxmanState } from './store';

const withStatus = (events: readonly EventItem[], id: string, status: EventStatus): EventItem[] =>
  events.map((e) => (e.id === id ? { ...e, status } : e));

/** Ids of the payments that are linked to a registrant or marked resolved in the event. */
function decidedPayments(s: TaxmanState, eventId: string): Set<string> {
  const ids = new Set<string>();
  for (const d of s.decisions[eventId] ?? []) if (d.type === 'assign' || d.type === 'resolvePayment') ids.add(d.paymentId);
  return ids;
}

/**
 * Marks the event checked and removes its decisions. The date does not tell that a payment decided here belongs here
 * when its own event is another one or unknown, so those payments are remembered as used, by their ids only. A payment
 * that is also decided in another event stays with that decision. `ownEvents` comes from the run, see MatchResult.
 */
export function markChecked(d: AppData, eventId: string, ownEvents: ReadonlyMap<string, string | null>): AppData {
  const elsewhere = new Set(
    Object.keys(d.taxman.decisions).filter((id) => id !== eventId).flatMap((id) => [...decidedPayments(d.taxman, id)]),
  );
  const remembered = new Set(d.used.filter((u) => u.eventId === eventId).map((u) => u.paymentId));
  const added: UsedPayment[] = [...decidedPayments(d.taxman, eventId)]
    .filter((id) => ownEvents.get(id) !== eventId && !elsewhere.has(id) && !remembered.has(id))
    .map((paymentId) => ({ paymentId, eventId }));
  return {
    ...d,
    events: withStatus(d.events, eventId, 'checked'),
    taxman: clearDecisions(d.taxman, eventId),
    used: [...d.used, ...added],
  };
}

/** Makes the event unchecked, and its used payments available again. */
export function reopenEvent(d: AppData, eventId: string): AppData {
  return {
    ...d,
    events: withStatus(d.events, eventId, 'unchecked'),
    used: d.used.filter((u) => u.eventId !== eventId),
  };
}
