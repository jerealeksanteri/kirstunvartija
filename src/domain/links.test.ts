import { describe, expect, it } from 'vitest';
import { deleteEvent, type EventItem, type LinkItem } from './catalogue';
import { emptyData, type AppData } from './data';
import { buildInstructions } from './instructions';
import {
  deleteLink,
  linkRows,
  restoreLink,
  saveLink,
  targetFields,
  targetGroups,
  targetInfo,
  targetKey,
  targetName,
  targetOf,
  type LinkTarget,
} from './links';
import type { Payment } from './payment';

const link = (id: string, over: Partial<LinkItem> = {}): LinkItem => ({
  id,
  eventId: null,
  reference: null,
  label: '',
  due: '',
  url: `https://example.com/${id}`,
  phone: '12345',
  amountCents: 1500,
  lock: true,
  savedAt: 1,
  ...over,
});

const e26: EventItem = {
  id: 'e26',
  reference: '1834',
  name: 'Pikkujoulut 2026',
  start: '2026-11-01',
  due: '2026-11-30',
  status: 'checked',
};
const e27: EventItem = {
  id: 'e27',
  reference: '1834',
  name: 'Pikkujoulut 2027',
  start: '2027-11-01',
  due: '2027-11-30',
  status: 'unchecked',
};

const mapping = { roles: {}, prices: {}, pricesConfirmed: false, suggested: {} };

/** 1834 has two events, 1847 a direct link, 1850 is archived. */
const full: AppData = {
  ...emptyData(),
  refs: [
    { reference: '1847', name: 'Jäsenmaksut', archived: false },
    { reference: '1850', name: 'Vanha', archived: true },
    { reference: '1834', name: 'Pikkujoulut', archived: false },
  ],
  events: [e26, e27],
  links: [
    link('l1', { eventId: 'e26', savedAt: 1, label: 'Joulujuhla' }),
    link('l2', { eventId: 'e27', savedAt: 3 }),
    link('l3', { reference: '1847', label: 'Jäsenmaksu', due: '2026-09-30', savedAt: 2 }),
    link('l4', { label: 'Lahjoitus', savedAt: 4 }),
  ],
  taxman: {
    version: 1,
    decisions: { e27: [{ type: 'resolvePayment', paymentId: 'p1', note: '' }] },
    mappings: { e27: mapping },
  },
};

const eventTarget = (eventId: string): LinkTarget => ({ kind: 'event', eventId });
const refTarget = (reference: string): LinkTarget => ({ kind: 'reference', reference });
const none: LinkTarget = { kind: 'none' };

const payment = (over: Partial<Payment> = {}): Payment => ({
  url: 'https://example.com/pay',
  phone: '12345',
  amount: 15,
  reference: '1834',
  event: 'Pikkujoulut 2027',
  due: '2027-11-30',
  lock: true,
  ...over,
});

function save(d: AppData, t: LinkTarget, p: Payment, now = 10, id = 'new') {
  const result = saveLink(d, t, p, now, () => id);
  if (!result.ok) throw new Error(result.error);
  return result;
}

const shape = (d: AppData, current: LinkTarget | null = null) =>
  targetGroups(d, current).map((g) => [g.label, g.options.map((o) => o.label)]);

const labels = (d: AppData, current: LinkTarget) => targetGroups(d, current).flatMap((g) => g.options.map((o) => o.label));

describe('targets', () => {
  it('gives a link the target it is tied to', () => {
    expect(full.links.map((l) => targetKey(targetOf(l)))).toEqual([
      'event:e26',
      'event:e27',
      'reference:1847',
      'none',
    ]);
  });

  it('lists open events by reference, newest first, and the choice without a reference last', () => {
    expect(shape(full)).toEqual([
      ['1834 · Pikkujoulut', ['Pikkujoulut 2027 · 1.11.2027–30.11.2027']],
      ['1847 · Jäsenmaksut', ['Ilman tapahtumaa']],
      ['Muut', ['Ilman vakioviitettä']],
    ]);
    const open = { ...full, events: [{ ...e26, status: 'unchecked' as const }, e27] };
    expect(targetGroups(open, null)[0]!.options.map((o) => [o.value, o.target])).toEqual([
      ['event:e27', eventTarget('e27')],
      ['event:e26', eventTarget('e26')],
    ]);
  });

  it('leaves out a reference whose events are all checked, and writes an event without dates by name', () => {
    const checked = { ...full, events: [e26] };
    expect(shape(checked).map(([label]) => label)).toEqual(['1847 · Jäsenmaksut', 'Muut']);
    const undated = { ...full, events: [{ ...e27, start: '', due: '' }] };
    expect(shape(undated)[0]).toEqual(['1834 · Pikkujoulut', ['Pikkujoulut 2027']]);
  });

  it('shows the target of an opened link even when it is checked or archived', () => {
    expect(shape(full, eventTarget('e26'))[0]![1]).toEqual([
      'Pikkujoulut 2027 · 1.11.2027–30.11.2027',
      'Pikkujoulut 2026 · 1.11.2026–30.11.2026 (tarkistettu)',
    ]);
    expect(shape(full, refTarget('1850'))[2]).toEqual(['1850 · Vanha', ['Ilman tapahtumaa (arkistoitu)']]);
    const archived = { ...full, refs: full.refs.map((r) => ({ ...r, archived: true })) };
    expect(labels(archived, eventTarget('e27'))).toEqual([
      'Pikkujoulut 2027 · 1.11.2027–30.11.2027 (arkistoitu)',
      'Ilman vakioviitettä',
    ]);
  });

  it('shows the direct target of an opened link on a reference that has events', () => {
    expect(shape(full, refTarget('1834'))[0]![1]).toEqual([
      'Pikkujoulut 2027 · 1.11.2027–30.11.2027',
      'Ilman tapahtumaa',
    ]);
  });
});

describe('targetFields', () => {
  const typed = { name: 'Kirjoitettu', due: '2026-12-31' };

  it('takes everything from an event', () => {
    expect(targetFields(full, eventTarget('e27'), typed)).toEqual({
      event: 'Pikkujoulut 2027',
      due: '2027-11-30',
      reference: '1834',
    });
  });

  it('takes the name and due date from the form without an event', () => {
    expect(targetFields(full, refTarget('1847'), typed)).toEqual({
      event: 'Kirjoitettu',
      due: '2026-12-31',
      reference: '1847',
    });
    expect(targetFields(full, none, typed)).toEqual({ event: 'Kirjoitettu', due: '2026-12-31', reference: '' });
  });

  it('gives the same payment instruction as typing the same details', () => {
    const ctx = {
      organisation: { name: 'Esimerkkiyhdistys ry', iban: 'FI21 1234 5600 0007 85', bic: 'NDEAFIHH' },
      template: null,
      accent: '#123456',
    };
    const fields = targetFields(full, eventTarget('e27'), { name: '', due: '' });
    const literal = { event: 'Pikkujoulut 2027', due: '2027-11-30', reference: '1834' };
    expect(buildInstructions(payment(fields), ctx)).toEqual(buildInstructions(payment(literal), ctx));
  });
});

describe('saveLink', () => {
  it('adds the link at the front, in cents', () => {
    const result = save(full, none, payment({ amount: 19.99, event: 'Lahja', due: '' }));
    expect(result.existed).toBe(false);
    expect(result.data.links).toEqual([
      {
        id: 'new',
        eventId: null,
        reference: null,
        label: 'Lahja',
        due: '',
        url: 'https://example.com/pay',
        phone: '12345',
        amountCents: 1999,
        lock: true,
        savedAt: 10,
      },
      ...full.links,
    ]);
  });

  it.each([
    ['an event', eventTarget('e27')],
    ['a reference', refTarget('1847')],
    ['nothing', none],
  ])('the same link moves to the front and does not multiply: %s', (_, target) => {
    const first = save(full, target, payment(), 10, 'first').data;
    const other = save(first, none, payment({ url: 'https://example.com/other' }), 11, 'other').data;
    const again = save(other, target, payment(), 12, 'second');
    expect(again.existed).toBe(true);
    expect(again.data.links).toHaveLength(other.links.length);
    expect(again.data.links[0]).toMatchObject({ id: 'first', savedAt: 12 });
  });

  it('the same url under another target is another link', () => {
    const first = save(full, eventTarget('e27'), payment(), 10, 'a').data;
    const second = save(first, eventTarget('e26'), payment(), 11, 'b');
    expect(second.existed).toBe(false);
    expect(second.data.links).toHaveLength(full.links.length + 2);
  });

  it.each([
    ['a reference', refTarget('1847')],
    ['nothing', none],
  ])('without an event the name and due date must also match: %s', (_, target) => {
    const first = save(full, target, payment(), 10, 'a').data;
    for (const other of [payment({ event: 'Toinen' }), payment({ due: '' })]) {
      const second = save(first, target, other, 11, 'b');
      expect(second.existed).toBe(false);
      expect(second.data.links).toHaveLength(full.links.length + 2);
    }
  });

  it('an event link stores no name or due date of its own', () => {
    expect(save(full, eventTarget('e27'), payment()).data.links[0]).toMatchObject({
      eventId: 'e27',
      reference: null,
      label: '',
      due: '',
    });
  });

  it('saving an event link again keeps the old name it was migrated with', () => {
    const old = full.links.find((l) => l.id === 'l1')!;
    const result = save(full, eventTarget('e26'), payment({ url: old.url }));
    expect(result.existed).toBe(true);
    expect(result.data.links[0]).toMatchObject({ id: 'l1', label: 'Joulujuhla', due: '' });
  });

  it('refuses a new direct link for a reference that has events', () => {
    expect(saveLink(full, refTarget('1834'), payment(), 10, () => 'new')).toEqual({
      ok: false,
      error: 'Viitteellä on tapahtumia – valitse tapahtuma.',
    });
    const old = link('old', { reference: '1834', label: 'Pikkujoulut 2027', due: '2027-11-30', url: payment().url });
    const again = save({ ...full, links: [old] }, refTarget('1834'), payment());
    expect(again.existed).toBe(true);
    expect(again.data.links).toEqual([{ ...old, savedAt: 10 }]);
  });
});

describe('saveLink with a target that is gone', () => {
  it.each([
    ['event', eventTarget('gone')],
    ['reference', refTarget('1863')],
  ])('refuses a missing %s and changes nothing', (_, target) => {
    const before = structuredClone(full);
    expect(saveLink(full, target, payment(), 10, () => 'new')).toEqual({ ok: false, error: 'Valitse maksun kohde.' });
    expect(full).toEqual(before);
  });
});

describe('deleting and restoring a link', () => {
  it('deleting the last link keeps the event, its decisions and mapping', () => {
    expect(deleteLink(full, 'l2')).toEqual({ ...full, links: full.links.filter((l) => l.id !== 'l2') });
  });

  it('undo brings the link back to its place', () => {
    for (const l of full.links) {
      const restored = restoreLink(deleteLink(full, l.id), l)!;
      expect(linkRows(restored)).toEqual(linkRows(full));
    }
  });

  it('undo does nothing when the event is gone', () => {
    const l = full.links.find((x) => x.eventId === 'e27')!;
    expect(restoreLink(deleteEvent(deleteLink(full, l.id), 'e27'), l)).toBeNull();
  });

  it('undo does nothing when the reference is gone', () => {
    const l = full.links.find((x) => x.reference === '1847')!;
    const without = deleteLink(full, l.id);
    expect(restoreLink({ ...without, refs: without.refs.filter((r) => r.reference !== '1847') }, l)).toBeNull();
  });

  it('undo does not add a link that is already there', () => {
    expect(restoreLink(full, full.links[0]!)).toEqual(full);
  });
});

describe('linkRows', () => {
  it('takes the name, dates and status from the event, newest first', () => {
    const rows = linkRows(full);
    expect(rows.map((r) => r.link.id)).toEqual(['l4', 'l2', 'l3', 'l1']);
    expect(rows.map(({ link: _, ...row }) => row)).toEqual([
      { name: 'Lahjoitus', oldName: '', start: '', due: '', reference: '', status: 'unchecked' },
      {
        name: 'Pikkujoulut 2027',
        oldName: '',
        start: '2027-11-01',
        due: '2027-11-30',
        reference: '1834',
        status: 'unchecked',
      },
      { name: 'Jäsenmaksu', oldName: '', start: '', due: '2026-09-30', reference: '1847', status: 'unchecked' },
      {
        name: 'Pikkujoulut 2026',
        oldName: 'Joulujuhla',
        start: '2026-11-01',
        due: '2026-11-30',
        reference: '1834',
        status: 'checked',
      },
    ]);
  });

  it('keeps the stored order of links saved at the same time', () => {
    const tied = { ...full, links: [link('b'), link('c', { savedAt: 2 }), link('a')] };
    expect(linkRows(tied).map((r) => r.link.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('targetInfo', () => {
  const c = {
    refs: [{ reference: '1834', name: 'Juhlat', archived: false }, { reference: '1847', name: 'Jäsenmaksut', archived: false }],
    events: [e26, { ...e26, id: 'old', start: '' }, { ...e26, id: 'bare', start: '', due: '' }],
    links: [],
  };

  it('tells the reference and the dates that are known', () => {
    expect(targetInfo(c, { kind: 'event', eventId: 'e26' })).toBe('Viite 1834 · 1.11.2026–30.11.2026');
    expect(targetInfo(c, { kind: 'event', eventId: 'old' })).toBe('Viite 1834 · eräpäivä 30.11.2026');
    expect(targetInfo(c, { kind: 'event', eventId: 'bare' })).toBe('Viite 1834');
    expect(targetInfo(c, { kind: 'reference', reference: '1847' })).toBe('Viite 1847');
  });

  it('is empty without a reference or a target', () => {
    expect(targetInfo(c, { kind: 'none' })).toBe('');
    expect(targetInfo(c, null)).toBe('');
  });
});

describe('targetName', () => {
  const c = {
    refs: [{ reference: '1834', name: 'Juhlat', archived: false }, { reference: '1847', name: 'Jäsenmaksut', archived: false }],
    events: [],
    links: [],
  };
  const direct = (reference: string): LinkTarget => ({ kind: 'reference', reference });

  it('is the name of a newly chosen reference', () => {
    expect(targetName(c, null, direct('1847'), '')).toBe('Jäsenmaksut');
    expect(targetName(c, direct('1834'), direct('1847'), 'Juhlat 2026')).toBe('Jäsenmaksut');
  });

  it('without a reference keeps what was typed, but not the name of the reference left behind', () => {
    expect(targetName(c, direct('1847'), { kind: 'none' }, 'Jäsenmaksut')).toBe('');
    expect(targetName(c, direct('1847'), { kind: 'none' }, 'Kahvit')).toBe('Kahvit');
    expect(targetName(c, null, { kind: 'none' }, 'Kahvit')).toBe('Kahvit');
  });
});
