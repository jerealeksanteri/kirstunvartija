import { describe, expect, it } from 'vitest';
import { groupEvents } from './group';
import type { SavedLink } from './saved-link';

let n = 0;
function link(over: Partial<SavedLink> = {}): SavedLink {
  n += 1;
  return {
    url: `https://example.com/pay/${n}`,
    phone: '12345',
    amount: 15,
    reference: '1834',
    event: 'Testitapahtuma',
    due: '2026-11-30',
    lock: false,
    savedAt: n,
    id: `id${n}`,
    start: '2026-11-01',
    status: 'unchecked',
    ...over,
  };
}

describe('groupEvents', () => {
  it('groups links by reference', () => {
    const a = link({ amount: 15, start: '2026-11-05', due: '2026-11-30' });
    const b = link({ amount: 20, start: '2026-11-01', due: '2026-11-28', phone: '23456' });
    const events = groupEvents([a, b]);
    expect(events).toHaveLength(1);
    const e = events[0]!;
    expect(e.reference).toBe('1834');
    expect(e.start).toBe('2026-11-01');
    expect(e.due).toBe('2026-11-30');
    expect(e.linkIds).toEqual([a.id, b.id]);
  });

  it('normalises references', () => {
    const events = groupEvents([link({ reference: '0 1834' }), link({ reference: '1834' })]);
    expect(events.map((e) => e.reference)).toEqual(['1834']);
  });

  it('name is the most common event name; a tie takes the newest link', () => {
    const common = groupEvents(
      [link({ event: 'A', savedAt: 1 }), link({ event: 'B', savedAt: 2 }), link({ event: 'A', savedAt: 3 })],
    )[0]!;
    expect(common.name).toBe('A');
    const tie = groupEvents([link({ event: 'A', savedAt: 1 }), link({ event: 'B', savedAt: 2 })])[0]!;
    expect(tie.name).toBe('B');
  });

  it('falls back to the reference when every name is blank', () => {
    const e = groupEvents([link({ event: ' ' }), link({ event: '' })])[0]!;
    expect(e.name).toBe('Viite 1834');
  });

  it('leaves out links without a reference', () => {
    expect(groupEvents([link({ reference: '' }), link({ reference: '000' })])).toEqual([]);
  });

  it('status is checked only when every link is checked', () => {
    const mixed = groupEvents([link({ status: 'checked' }), link()])[0]!;
    expect(mixed.status).toBe('unchecked');
    const done = groupEvents([link({ status: 'checked' }), link({ status: 'checked', due: '' })])[0]!;
    expect(done.status).toBe('checked');
  });

  it('a reference without any due date has none', () => {
    expect(groupEvents([link({ due: '' })])[0]!.due).toBe('');
  });

  it('orders by due ascending, then reference, regardless of input order', () => {
    const x = link({ reference: '20', due: '2026-11-10' });
    const y = link({ reference: '3', due: '2026-11-10' });
    const z = link({ reference: '1', due: '2026-11-20' });
    const refs = (ls: SavedLink[]) => groupEvents(ls).map((e) => e.reference);
    expect(refs([z, x, y])).toEqual(['3', '20', '1']);
    expect(refs([y, z, x])).toEqual(['3', '20', '1']);
  });
});
