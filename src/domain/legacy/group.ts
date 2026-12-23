/** The events the versions before the database worked out from the saved links: one for each reference. */

import { compareRefs, normaliseRef } from '../taxman/references';
import type { LinkStatus, SavedLink } from './saved-link';

export interface LegacyEvent {
  readonly reference: string;
  readonly name: string;
  readonly start: string;
  readonly due: string;
  readonly status: LinkStatus;
  readonly linkIds: readonly string[];
}

/** Newest first; ties go to the later link in the input. */
function newestFirst(links: readonly SavedLink[]): SavedLink[] {
  return links
    .map((link, index) => ({ link, index }))
    .sort((a, b) => b.link.savedAt - a.link.savedAt || b.index - a.index)
    .map((x) => x.link);
}

/** The most common name; a tie takes the newest link's. */
function commonName(links: readonly SavedLink[], fallback: string): string {
  const counts = new Map<string, number>();
  for (const l of newestFirst(links)) {
    const name = l.event.trim();
    if (name !== '') counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  let name = fallback;
  let top = 0;
  for (const [candidate, count] of counts) {
    if (count > top) {
      top = count;
      name = candidate;
    }
  }
  return name;
}

function groupOf(reference: string, links: readonly SavedLink[]): LegacyEvent {
  const known = (dates: readonly string[]) => dates.filter((d) => d !== '').sort();
  return {
    reference,
    name: commonName(links, `Viite ${reference}`),
    start: known(links.map((l) => l.start))[0] ?? '',
    due: known(links.map((l) => l.due)).at(-1) ?? '',
    status: links.every((l) => l.status === 'checked') ? 'checked' : 'unchecked',
    linkIds: links.map((l) => l.id),
  };
}

/** By due date (none last), then reference. Links without a reference belong to no event. */
export function groupEvents(links: readonly SavedLink[]): LegacyEvent[] {
  const groups = new Map<string, SavedLink[]>();
  for (const l of links) {
    const ref = normaliseRef(l.reference);
    if (ref === '') continue;
    const group = groups.get(ref);
    if (group) group.push(l);
    else groups.set(ref, [l]);
  }
  return [...groups].map(([ref, ls]) => groupOf(ref, ls)).sort((a, b) => {
    if (a.due !== b.due) {
      if (a.due === '') return 1;
      if (b.due === '') return -1;
      return a.due < b.due ? -1 : 1;
    }
    return compareRefs(a.reference, b.reference);
  });
}
