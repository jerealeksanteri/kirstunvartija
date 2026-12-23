import type { SavedLink } from '../saved-link';
import { normaliseRef } from './references';

export interface TaxEvent {
  /** The key of the event's decisions, mapping and files; for now the reference. */
  readonly id: string;
  readonly reference: string;
  readonly name: string;
  readonly pricesCents: readonly number[];
  readonly start: string;
  readonly due: string;
  readonly salesPoints: readonly string[];
  readonly linkIds: readonly string[];
  readonly linkUrl: string | null;
  readonly status: 'unchecked' | 'checked';
  readonly warnings: readonly string[];
  readonly selectable: boolean;
  readonly blockedReason: string | null;
}

export interface UngroupedLink {
  readonly linkId: string;
  readonly name: string;
  readonly reason: string;
}

const NO_REFERENCE = 'Ei vakioviitettä – ei voi tarkistaa.';
const NO_DUE = 'Ei eräpäivää – lisää eräpäivä Maksulinkeissä.';
const NOT_YET = 'Eräpäivä ei ole vielä mennyt.';
const DUE_WARNING = 'Saman viitteen linkeillä on eri eräpäiviä – käytetään myöhäisintä.';

/** Newest first; ties go to the later link in the input. */
function newestFirst(links: readonly SavedLink[]): SavedLink[] {
  return links
    .map((link, index) => ({ link, index }))
    .sort((a, b) => b.link.savedAt - a.link.savedAt || b.index - a.index)
    .map((x) => x.link);
}

function earliest(values: readonly string[]): string {
  let best = '';
  for (const v of values) if (v !== '' && (best === '' || v < best)) best = v;
  return best;
}

/** Shorter reference first, then lexically, so 987 comes before 1834. */
export function compareRefs(a: string, b: string): number {
  return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);
}

function buildEvent(reference: string, links: readonly SavedLink[], today: string): TaxEvent {
  const newest = newestFirst(links);
  const counts = new Map<string, number>();
  for (const l of newest) {
    const name = l.event.trim();
    if (name !== '') counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const names = [...counts.keys()]; // first seen = newest link first
  let name = `Viite ${reference}`;
  let top = 0;
  for (const [candidate, count] of counts) {
    if (count > top) {
      top = count;
      name = candidate;
    }
  }

  const prices = [...new Set(links.map((l) => Math.round(l.amount * 100)))].sort((a, b) => a - b);
  const dues = [...new Set(links.map((l) => l.due).filter((d) => d !== ''))].sort();
  const due = dues.length > 0 ? dues[dues.length - 1]! : '';
  const status = links.every((l) => l.status === 'checked') ? 'checked' : 'unchecked';

  const warnings: string[] = [];
  if (names.length > 1) warnings.push(`Saman viitteen linkeillä on eri tapahtumanimiä: ${names.join(', ')}.`);
  if (dues.length > 1) warnings.push(DUE_WARNING);

  let selectable = false;
  let blockedReason: string | null = null;
  if (status === 'unchecked') {
    if (due === '') blockedReason = NO_DUE;
    else if (due >= today) blockedReason = NOT_YET;
    else selectable = true;
  }

  return {
    id: reference,
    reference,
    name,
    pricesCents: prices,
    start: earliest(links.map((l) => l.start)),
    due,
    salesPoints: [...new Set(links.map((l) => l.phone))].sort(),
    linkIds: links.map((l) => l.id),
    linkUrl: prices.length === 1 ? newest[0]!.url : null,
    status,
    warnings,
    selectable,
    blockedReason,
  };
}

export function groupEvents(
  links: readonly SavedLink[],
  today: string,
): { events: TaxEvent[]; ungrouped: UngroupedLink[] } {
  const groups = new Map<string, SavedLink[]>();
  const ungrouped: UngroupedLink[] = [];
  for (const l of links) {
    const ref = normaliseRef(l.reference);
    if (ref === '') {
      ungrouped.push({ linkId: l.id, name: l.event.trim() || 'nimetön linkki', reason: NO_REFERENCE });
      continue;
    }
    const group = groups.get(ref);
    if (group) group.push(l);
    else groups.set(ref, [l]);
  }
  const events = [...groups].map(([ref, ls]) => buildEvent(ref, ls, today));
  events.sort((a, b) => {
    if (a.due !== b.due) {
      if (a.due === '') return 1;
      if (b.due === '') return -1;
      return a.due < b.due ? -1 : 1;
    }
    return compareRefs(a.reference, b.reference);
  });
  return { events, ungrouped };
}

export function downloadRange(selected: readonly TaxEvent[], today: string): { from: string; to: string } {
  return { from: earliest(selected.map((e) => e.start)) || today, to: today };
}

export function knownReferences(links: readonly SavedLink[]): Set<string> {
  const out = new Set<string>();
  for (const l of links) {
    const ref = normaliseRef(l.reference);
    if (ref !== '') out.add(ref);
  }
  return out;
}

/** The sales points of all links on each reference. */
export function salesPointsByReference(links: readonly SavedLink[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const l of links) {
    const ref = normaliseRef(l.reference);
    if (ref !== '') out.set(ref, (out.get(ref) ?? new Set<string>()).add(l.phone));
  }
  return out;
}
