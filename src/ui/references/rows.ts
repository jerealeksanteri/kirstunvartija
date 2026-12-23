/** What the Vakioviitteet page lists and says, without the DOM. */
import { compareEvents, eventSpan, type Catalogue, type deletionCounts, type EventItem, type StandardRef } from '../../domain/catalogue';
import { plural } from '../../domain/format';
import { compareRefs } from '../../domain/taxman/references';

export interface EventRow {
  readonly event: EventItem;
  readonly links: number;
}

export interface RefRow {
  readonly ref: StandardRef;
  /** Newest first. */
  readonly events: readonly EventRow[];
  /** Links under the reference itself, without an event. */
  readonly directLinks: number;
}

/** The references in number order, the archived ones apart. */
export function refRows(c: Catalogue): { readonly listed: RefRow[]; readonly archived: RefRow[] } {
  const rows = [...c.refs].sort((a, b) => compareRefs(a.reference, b.reference)).map((ref): RefRow => ({
    ref,
    events: c.events
      .filter((e) => e.reference === ref.reference)
      .sort((a, b) => compareEvents(b, a))
      .map((event) => ({ event, links: c.links.filter((l) => l.eventId === event.id).length })),
    directLinks: c.links.filter((l) => l.reference === ref.reference).length,
  }));
  return { listed: rows.filter((r) => !r.ref.archived), archived: rows.filter((r) => r.ref.archived) };
}

const linkCount = (n: number): string => plural(n, 'linkki', 'linkkiä');

/** The line under a reference that has no events, or that also has links without one; otherwise ''. */
export function refNote(row: RefRow): string {
  if (row.events.length === 0) return `Ei tapahtumia · ${linkCount(row.directLinks)}`;
  return row.directLinks > 0 ? `Lisäksi ${linkCount(row.directLinks)} ilman tapahtumaa.` : '';
}

/** The dates as far as they are known, and the number of links. */
export function eventDetails(row: EventRow): string {
  return [eventSpan(row.event), linkCount(row.links)].filter(Boolean).join(' · ');
}

/** Asks about deleting an event, and tells what goes with it. */
export function deletionQuestion(title: string, counts: ReturnType<typeof deletionCounts>): string {
  const counted = [
    counts.links > 0 && linkCount(counts.links),
    counts.decisions > 0 && plural(counts.decisions, 'päätös', 'päätöstä'),
    counts.used > 0 && plural(counts.used, 'käytetyn maksun tunniste', 'käytetyn maksun tunnistetta'),
    counts.debts > 0 && plural(counts.debts, 'perintätapaus', 'perintätapausta'),
  ].filter((part) => part !== false);
  const list = [counted.slice(0, -1).join(', '), ...counted.slice(-1)].filter(Boolean).join(' ja ');
  const all = [list, counts.mapping ? 'ilmoittautumisten mäppäys' : ''].filter(Boolean).join(' sekä ');
  return `Poistetaanko ${title}? ${all ? `Samalla poistetaan ${all}. ` : ''}Tätä ei voi perua.`;
}

export const refKey = (reference: string): string => `ref:${reference}`;
export const eventKey = (id: string): string => `event:${id}`;

/** A key for every row, in the order of the page. */
export function rowKeys(rows: readonly RefRow[]): string[] {
  return rows.flatMap((r) => [refKey(r.ref.reference), ...r.events.map((e) => eventKey(e.event.id))]);
}

/**
 * The row that takes focus when `gone` has left the page: the next or the previous one of its kind, for an event under
 * the same reference, and after its last event the reference itself. Null when no such row is left.
 */
export function neighbour(before: readonly RefRow[], after: readonly string[], gone: string): string | null {
  const nearest = (keys: readonly string[]): string | undefined => {
    const at = keys.indexOf(gone);
    return [...keys.slice(at + 1), ...keys.slice(0, Math.max(at, 0)).reverse()].find((key) => after.includes(key));
  };
  const refs = before.map((r) => refKey(r.ref.reference));
  const parent = before.find((r) => r.events.some((e) => eventKey(e.event.id) === gone));
  if (!parent) return nearest(refs) ?? null;
  const own = refKey(parent.ref.reference);
  return nearest(parent.events.map((e) => eventKey(e.event.id))) ?? (after.includes(own) ? own : null);
}
