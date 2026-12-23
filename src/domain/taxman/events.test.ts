import { describe, expect, it } from 'vitest';
import type { SavedLink } from '../saved-link';
import { downloadRange, groupEvents, knownReferences, salesPointsByReference } from './events';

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

const TODAY = '2026-12-15';

describe('groupEvents', () => {
  it('groups links by reference', () => {
    const a = link({ amount: 15, start: '2026-11-05', due: '2026-11-30' });
    const b = link({ amount: 20, start: '2026-11-01', due: '2026-11-28', phone: '23456' });
    const { events, ungrouped } = groupEvents([a, b], TODAY);
    expect(ungrouped).toEqual([]);
    expect(events).toHaveLength(1);
    const e = events[0]!;
    expect(e.reference).toBe('1834');
    expect(e.pricesCents).toEqual([1500, 2000]);
    expect(e.start).toBe('2026-11-01');
    expect(e.due).toBe('2026-11-30');
    expect(e.warnings).toContain('Saman viitteen linkeillä on eri eräpäiviä – käytetään myöhäisintä.');
    expect(e.linkUrl).toBeNull();
    expect(e.salesPoints).toEqual(['12345', '23456']);
    expect(e.linkIds).toEqual([a.id, b.id]);
  });

  it('uses the reference as the event id', () => {
    expect(groupEvents([link({ reference: '0 1834' })], TODAY).events.map((e) => e.id)).toEqual(['1834']);
  });

  it('normalises references and converts euros to cents without float drift', () => {
    const a = link({ amount: 19.9, reference: '0 1834' });
    const { events } = groupEvents([a, link({ amount: 19.9, reference: '1834' })], TODAY);
    expect(events).toHaveLength(1);
    expect(events[0]!.pricesCents).toEqual([1990]);
    expect(events[0]!.linkUrl).not.toBeNull();
  });

  it('linkUrl is the newest link url when there is one price', () => {
    const a = link({ savedAt: 5 });
    const b = link({ savedAt: 9 });
    const c = link({ savedAt: 7 });
    expect(groupEvents([a, b, c], TODAY).events[0]!.linkUrl).toBe(b.url);
  });

  it('name is the most common event name; a tie takes the newest link', () => {
    const common = groupEvents(
      [link({ event: 'A', savedAt: 1 }), link({ event: 'B', savedAt: 2 }), link({ event: 'A', savedAt: 3 })],
      TODAY,
    ).events[0]!;
    expect(common.name).toBe('A');
    const tie = groupEvents([link({ event: 'A', savedAt: 1 }), link({ event: 'B', savedAt: 2 })], TODAY).events[0]!;
    expect(tie.name).toBe('B');
    expect(tie.warnings).toContain('Saman viitteen linkeillä on eri tapahtumanimiä: B, A.');
  });

  it('falls back to the reference when every name is blank', () => {
    const e = groupEvents([link({ event: ' ' }), link({ event: '' })], TODAY).events[0]!;
    expect(e.name).toBe('Viite 1834');
    expect(e.warnings).toEqual([]);
  });

  it('links without a reference are ungrouped', () => {
    const a = link({ reference: '', event: 'Joku' });
    const b = link({ reference: '000', event: '' });
    const { events, ungrouped } = groupEvents([a, b], TODAY);
    expect(events).toEqual([]);
    expect(ungrouped).toEqual([
      { linkId: a.id, name: 'Joku', reason: 'Ei vakioviitettä – ei voi tarkistaa.' },
      { linkId: b.id, name: 'nimetön linkki', reason: 'Ei vakioviitettä – ei voi tarkistaa.' },
    ]);
  });

  it('a reference without any due date is not selectable', () => {
    const e = groupEvents([link({ due: '' })], TODAY).events[0]!;
    expect(e.due).toBe('');
    expect(e.selectable).toBe(false);
    expect(e.blockedReason).toBe('Ei eräpäivää – lisää eräpäivä Maksulinkeissä.');
  });

  it('selectable only when due < today', () => {
    const l = link({ due: '2026-11-30' });
    const same = groupEvents([l], '2026-11-30').events[0]!;
    expect(same.selectable).toBe(false);
    expect(same.blockedReason).toBe('Eräpäivä ei ole vielä mennyt.');
    const after = groupEvents([l], '2026-12-01').events[0]!;
    expect(after.selectable).toBe(true);
    expect(after.blockedReason).toBeNull();
  });

  it('status is checked only when every link is checked; checked is not selectable', () => {
    const mixed = groupEvents([link({ status: 'checked' }), link()], TODAY).events[0]!;
    expect(mixed.status).toBe('unchecked');
    const done = groupEvents([link({ status: 'checked' }), link({ status: 'checked', due: '' })], TODAY).events[0]!;
    expect(done.status).toBe('checked');
    expect(done.selectable).toBe(false);
    expect(done.blockedReason).toBeNull();
  });

  it('orders by due ascending, then reference, regardless of input order', () => {
    const x = link({ reference: '20', due: '2026-11-10' });
    const y = link({ reference: '3', due: '2026-11-10' });
    const z = link({ reference: '1', due: '2026-11-20' });
    const refs = (ls: SavedLink[]) => groupEvents(ls, TODAY).events.map((e) => e.reference);
    expect(refs([z, x, y])).toEqual(['3', '20', '1']);
    expect(refs([y, z, x])).toEqual(['3', '20', '1']);
  });
});

describe('downloadRange', () => {
  it('runs from the earliest start of the selected events to today', () => {
    const { events } = groupEvents(
      [link({ reference: '1', start: '2026-11-05' }), link({ reference: '2', start: '2026-10-20' })],
      TODAY,
    );
    expect(downloadRange(events, TODAY)).toEqual({ from: '2026-10-20', to: TODAY });
  });
  it('falls back to today when no start is known', () => {
    const { events } = groupEvents([link({ start: '' })], TODAY);
    expect(downloadRange(events, TODAY)).toEqual({ from: TODAY, to: TODAY });
  });
});

describe('knownReferences', () => {
  it('collects normalised non-empty references', () => {
    const s = knownReferences([link({ reference: '0018 34' }), link({ reference: '' }), link({ reference: '000' })]);
    expect([...s]).toEqual(['1834']);
  });
});

describe('salesPointsByReference', () => {
  it('collects the sales points of every link on a reference', () => {
    const points = salesPointsByReference([
      link({ reference: '1834', phone: '12345' }),
      link({ reference: '0018 34', phone: '34567' }),
      link({ reference: '1847', phone: '23456' }),
      link({ reference: '', phone: '99999' }),
    ]);
    expect(points).toEqual(new Map([['1834', new Set(['12345', '34567'])], ['1847', new Set(['23456'])]]));
  });
});
