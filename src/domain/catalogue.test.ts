import { describe, expect, it } from 'vitest';
import {
  attachableLinks,
  checkStart,
  compareEvents,
  deleteEvent,
  deleteRef,
  deletionCounts,
  eventLabel,
  eventSpan,
  eventTitle,
  saveEvent,
  saveEventWithRef,
  saveRef,
  setArchived,
  type EventItem,
  type LinkItem,
  type Outcome,
} from './catalogue';
import { emptyData, type AppData } from './data';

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
  name: 'Pikkujoulut',
  start: '2026-11-01',
  due: '2026-11-30',
  status: 'checked',
};
const e27: EventItem = { ...e26, id: 'e27', start: '2027-11-01', due: '2027-11-30', status: 'unchecked' };

const mapping = { roles: {}, prices: {}, pricesConfirmed: false, suggested: {} };

const debt = (id: string, eventId: string): AppData['debts'][number] => ({
  id, eventId, registrantId: 'matti@example.com', name: 'Matti Meikäläinen', email: 'matti@example.com',
  amountCents: 1500, note: '', created: '2027-01-02', contacts: [],
});

/** 1834 has two events, 1847 direct links, 1850 nothing. */
const data: AppData = {
  ...emptyData(),
  refs: [
    { reference: '1834', name: 'Pikkujoulut', archived: false },
    { reference: '1847', name: 'Jäsenmaksut', archived: false },
    { reference: '1850', name: 'Vanha', archived: true },
  ],
  events: [e26, e27],
  links: [
    link('l1', { eventId: 'e26' }),
    link('l2', { eventId: 'e27' }),
    link('l3', { reference: '1847', label: 'Jäsenmaksu', due: '2026-09-30' }),
    link('l4', { reference: '1847', label: 'Kannatus', due: '2026-10-31' }),
    link('l5', { label: 'Lahjoitus' }),
  ],
  taxman: {
    version: 1,
    decisions: {
      e26: [{ type: 'resolvePayment', paymentId: 'p1', note: '' }],
      e27: [{ type: 'resolvePayment', paymentId: 'p2', note: '' }],
    },
    mappings: { e26: mapping, e27: mapping },
  },
  used: [
    { paymentId: 'p3', eventId: 'e26' },
    { paymentId: 'p4', eventId: 'e27' },
    { paymentId: 'p5', eventId: 'e27' },
  ],
  debts: [debt('d1', 'e26'), debt('d2', 'e27')],
};

function ok<T>(outcome: Outcome<T>): T {
  if (!outcome.ok) throw new Error(JSON.stringify(outcome.errors));
  return outcome.data;
}

const errors = (outcome: Outcome<unknown>) => (outcome.ok ? {} : outcome.errors);

const refInput = (reference: string, name = 'Uusi', original: string | null = null) => ({ original, reference, name });

const eventInput = (over: Partial<Parameters<typeof saveEvent>[1]> = {}) => ({
  id: null,
  reference: '1847',
  name: 'Jäsenmaksu',
  start: '2026-09-01',
  due: '2026-09-30',
  attachLinks: false,
  ...over,
});

/** An event's own values as the input that saves it again. */
const unchanged = (e: EventItem) =>
  eventInput({ id: e.id, reference: e.reference, name: e.name, start: e.start, due: e.due });

const newId = () => 'new';

describe('saveRef', () => {
  const taken = 'Vakioviite on jo luettelossa.';
  const locked = 'Numeroa ei voi muuttaa, kun viitteellä on tapahtumia tai linkkejä.';

  it('adds a reference that is not archived', () => {
    expect(ok(saveRef(data, refInput('1863', ' Sitsit '))).refs.at(-1)).toEqual({
      reference: '1863',
      name: 'Sitsit',
      archived: false,
    });
  });

  it('stores the number without leading zeros and spaces', () => {
    const empty = emptyData();
    const outcome = saveRef(empty, refInput(' 0 18 34'));
    expect(ok(outcome).refs[0]!.reference).toBe('1834');
    expect(outcome.reference).toBe('1834');
  });

  it('asks for a number', () => {
    expect(errors(saveRef(data, refInput('  ')))).toEqual({ reference: 'Anna vakioviite.' });
    expect(errors(saveRef(data, refInput('0000')))).toEqual({ reference: 'Anna vakioviite.' });
  });

  it.each([
    ['1835', /^Tarkistenumero ei täsmää/],
    ['18a4', /^Vakioviite on numero/],
    ['123', /^Viitenumerossa on 4–20 numeroa\.$/],
    ['0019', /^Tarkistenumero ei täsmää/],
    // Valid as typed, but too short once the zeros are gone.
    ['0013', /^Viitenumerossa on 4–20 numeroa\.$/],
  ])('refuses the number %s', (reference, message) => {
    expect(errors(saveRef(data, refInput(reference))).reference).toMatch(message);
  });

  it('refuses a number that is already listed, archived or not, also with a leading zero', () => {
    for (const reference of ['1834', '1850', '01834']) {
      expect(errors(saveRef(data, refInput(reference)))).toEqual({ reference: taken });
    }
    expect(errors(saveRef(data, refInput('1834', 'Uusi', '1850')))).toEqual({ reference: taken });
  });

  it('asks for a name, together with the other errors', () => {
    expect(errors(saveRef(data, refInput('1834', ' ')))).toEqual({
      reference: taken,
      name: 'Anna vakioviitteelle nimi.',
    });
  });

  it('renames a reference in use and keeps it archived', () => {
    expect(ok(saveRef(data, refInput('1834', 'Uusi nimi', '1834'))).refs[0]!.name).toBe('Uusi nimi');
    expect(ok(saveRef(data, refInput('1850', 'Uusi nimi', '1850'))).refs[2]).toEqual({
      reference: '1850',
      name: 'Uusi nimi',
      archived: true,
    });
  });

  // Old rows may be listed without a valid check digit, and in use their number cannot be changed either.
  it.each([
    ['an event', { ...data, events: [{ ...e26, reference: '1835' }], links: [] }],
    ['a direct link', { ...data, events: [], links: [link('l1', { reference: '1835' })] }],
  ])('renames an unchanged number without a valid check digit that has %s', (_, rest) => {
    const migrated = { ...rest, refs: [{ reference: '1835', name: 'Vanha', archived: false }] };
    for (const typed of ['1835', ' 0 18 35']) {
      expect(ok(saveRef(migrated, refInput(typed, 'Uusi nimi', '1835')))).toEqual({
        ...migrated,
        refs: [{ reference: '1835', name: 'Uusi nimi', archived: false }],
      });
    }
  });

  it('checks a number that is changed to an invalid one', () => {
    expect(errors(saveRef(data, refInput('1835', 'Vanha', '1850'))).reference).toMatch(/^Tarkistenumero ei täsmää/);
  });

  it('keeps the number of a reference with events or direct links', () => {
    for (const original of ['1834', '1847']) {
      expect(errors(saveRef(data, refInput('1863', 'Uusi', original)))).toEqual({ reference: locked });
    }
  });

  it('changes the number of an unused reference in place', () => {
    expect(ok(saveRef(data, refInput('1863', 'Vanha', '1850'))).refs.map((r) => r.reference)).toEqual([
      '1834',
      '1847',
      '1863',
    ]);
  });
});

describe('deleting and archiving a reference', () => {
  const inUse = 'Vakioviitettä ei voi poistaa, kun sillä on tapahtumia tai linkkejä. Arkistoi se.';

  it('deletes only a reference without events and direct links', () => {
    expect(errors(deleteRef(data, '1834'))).toEqual({ reference: inUse });
    expect(errors(deleteRef(data, '1847'))).toEqual({ reference: inUse });
    expect(ok(deleteRef(data, '1850'))).toEqual({ ...data, refs: data.refs.slice(0, 2) });
  });

  it('archives and restores', () => {
    const archived = setArchived(data, '1834', true);
    expect(archived.refs.map((r) => r.archived)).toEqual([true, false, true]);
    expect(setArchived(archived, '1834', false)).toEqual(data);
  });
});

describe('saveEvent', () => {
  const sameStart = 'Samalla vakioviitteellä on jo tapahtuma, joka alkaa samana päivänä.';

  it('adds an unchecked event and gives its id', () => {
    const outcome = saveEvent(data, eventInput({ name: ' Syyskausi ', due: '' }), newId);
    expect(outcome.id).toBe('new');
    expect(ok(outcome).events.at(-1)).toEqual({
      id: 'new',
      reference: '1847',
      name: 'Syyskausi',
      start: '2026-09-01',
      due: '',
      status: 'unchecked',
    });
  });

  it('saving an event without changes is allowed', () => {
    const outcome = saveEvent(data, unchanged(e26), newId);
    expect(outcome.id).toBe('e26');
    expect(ok(outcome)).toEqual(data);
  });

  it('asks for a name and a start', () => {
    expect(errors(saveEvent(data, eventInput({ name: ' ', start: '' }), newId))).toEqual({
      name: 'Anna tapahtumalle nimi.',
      start: 'Anna aloituspäivä.',
    });
  });

  it('refuses dates that do not exist', () => {
    expect(errors(saveEvent(data, eventInput({ start: '2026-02-30', due: '2026-11-31' }), newId))).toEqual({
      start: 'Anna aloituspäivä.',
      due: 'Tarkista eräpäivä.',
    });
  });

  it('refuses a start after the due date', () => {
    expect(errors(saveEvent(data, eventInput({ start: '2026-10-01' }), newId))).toEqual({
      start: 'Aloituspäivä ei voi olla eräpäivän jälkeen.',
    });
  });

  it('refuses the start of another event on the same reference', () => {
    const input = eventInput({ reference: '1834', start: e26.start, due: '' });
    expect(errors(saveEvent(data, input, newId))).toEqual({ start: sameStart });
    expect(errors(saveEvent(data, { ...input, id: 'e27' }, newId))).toEqual({ start: sameStart });
    expect(saveEvent(data, { ...input, reference: '1847' }, newId).ok).toBe(true);
  });

  it('asks for a listed reference', () => {
    expect(errors(saveEvent(data, eventInput({ reference: '' }), newId))).toEqual({ reference: 'Anna vakioviite.' });
  });

  it('keeps the reference of an event with links', () => {
    expect(errors(saveEvent(data, { ...unchanged(e26), reference: '1850' }, newId))).toEqual({
      reference: 'Viitettä ei voi vaihtaa, kun tapahtumalla on linkkejä.',
    });
  });

  it('moves an event without links and keeps its status', () => {
    const bare = { ...data, links: data.links.filter((l) => l.eventId !== 'e26') };
    const next = ok(saveEvent(bare, { ...unchanged(e26), reference: '1850' }, newId));
    expect(next.events[0]).toEqual({ ...e26, reference: '1850' });
  });

  it('a first event takes the direct links only when asked', () => {
    const taken = ok(saveEvent(data, eventInput({ attachLinks: true }), newId));
    expect(taken.links.slice(2)).toEqual([
      // The label repeats the event's name, so it goes; another label stays.
      link('l3', { eventId: 'new' }),
      link('l4', { eventId: 'new', label: 'Kannatus' }),
      link('l5', { label: 'Lahjoitus' }),
    ]);
    expect(ok(saveEvent(data, eventInput(), newId)).links).toEqual(data.links);
  });

  it('a later event never takes direct links', () => {
    const first = ok(saveEvent(data, eventInput(), newId));
    const later = ok(saveEvent(first, eventInput({ start: '2027-09-01', due: '', attachLinks: true }), () => 'later'));
    expect(later.links).toEqual(data.links);
  });

  it('editing an event never takes direct links', () => {
    const first = ok(saveEvent(data, eventInput(), newId));
    const edited = ok(saveEvent(first, eventInput({ id: 'new', attachLinks: true }), newId));
    expect(edited.links).toEqual(data.links);
  });
});

describe('deleting an event', () => {
  it('deleting an event deletes its links, decisions, mapping and used payments, its cases and nothing else', () => {
    expect(deleteEvent(data, 'e27')).toEqual({
      ...data,
      events: [e26],
      links: data.links.filter((l) => l.id !== 'l2'),
      taxman: { version: 1, decisions: { e26: data.taxman.decisions.e26 }, mappings: { e26: mapping } },
      used: [{ paymentId: 'p3', eventId: 'e26' }],
      debts: [data.debts[0]],
    });
  });

  it('counts what goes with the event', () => {
    expect(deletionCounts(data, 'e27')).toEqual({ links: 1, decisions: 1, used: 2, debts: 1, mapping: true });
    expect(deletionCounts(data, 'nope')).toEqual({ links: 0, decisions: 0, used: 0, debts: 0, mapping: false });
  });
});

describe('ordering and naming events', () => {
  it('orders by reference, start and id', () => {
    const list = [
      { ...e27, id: 'b' },
      { ...e26, id: 'other', reference: '987' },
      { ...e27, id: 'a' },
      e26,
    ];
    expect([...list].sort(compareEvents).map((e) => e.id)).toEqual(['other', 'e26', 'a', 'b']);
  });

  it('an event without a start sorts first within its reference', () => {
    const migrated = { ...e27, id: 'z', start: '' };
    expect([e26, migrated].sort(compareEvents)).toEqual([migrated, e26]);
  });

  it('writes the dates an event has', () => {
    expect(eventSpan(e26)).toBe('1.11.2026–30.11.2026');
    expect(eventSpan({ ...e26, due: '' })).toBe('alkaen 1.11.2026');
    expect(eventSpan({ ...e26, start: '' })).toBe('eräpäivä 30.11.2026');
    expect(eventSpan({ ...e26, start: '', due: '' })).toBe('');
  });

  it('events of one reference are told apart by dates', () => {
    expect(eventLabel(e26, [e26])).toBe('Pikkujoulut (viite 1834)');
    expect(eventLabel(e26, [e26, e27])).toBe('Pikkujoulut (viite 1834, 1.11.2026–30.11.2026)');
    expect(eventTitle(e26, [e26, e27])).toBe('Pikkujoulut (1.11.2026–30.11.2026)');
    expect(eventTitle(e26, [e26, { ...e27, reference: '1847' }])).toBe('Pikkujoulut');
  });

  it('leaves out the dates an event does not have', () => {
    const bare = { ...e26, start: '', due: '' };
    expect(eventTitle(bare, [bare, e27])).toBe('Pikkujoulut');
    expect(eventLabel(bare, [bare, e27])).toBe('Pikkujoulut (viite 1834)');
  });
});

describe('checkStart', () => {
  it('refuses a start after the due date', () => {
    expect(checkStart('2026-12-01', '2026-11-30')).toBe('Aloituspäivä ei voi olla eräpäivän jälkeen.');
  });
  it('accepts the same day, an empty start or an empty due date', () => {
    expect(checkStart('2026-11-30', '2026-11-30')).toBeNull();
    expect(checkStart('', '2026-11-30')).toBeNull();
    expect(checkStart('2026-12-01', '')).toBeNull();
  });
});

describe('attachableLinks', () => {
  const d: AppData = {
    ...emptyData(),
    refs: [{ reference: '1834', name: 'Pikkujoulut', archived: false }, { reference: '1847', name: 'Jäsenmaksut', archived: false }],
    links: [link('a', { reference: '1847' }), link('b', { reference: '1847' }), link('c'), link('d', { reference: '1834' })],
  };

  it('counts the direct links of a reference that has no events yet', () => {
    expect(attachableLinks(d, '1847')).toBe(2);
    expect(attachableLinks(d, '1821')).toBe(0);
    expect(attachableLinks(d, '')).toBe(0);
  });

  it('is 0 when the reference already has an event', () => {
    expect(attachableLinks({ ...d, events: [e26] }, '1834')).toBe(0);
  });
});

describe('saveEventWithRef', () => {
  const input = { id: null, reference: '', name: 'Sitsit', start: '2026-12-01', due: '2026-12-10', attachLinks: false };
  const empty = emptyData();

  it('adds a new reference and its event together', () => {
    const out = saveEventWithRef(empty, { reference: '00 18 34', name: ' Juhlat ' }, input, () => 'new');
    if (!out.ok) throw new Error(JSON.stringify(out.errors));
    expect(out.id).toBe('new');
    expect(out.data.refs).toEqual([{ reference: '1834', name: 'Juhlat', archived: false }]);
    expect(out.data.events).toEqual([
      { id: 'new', reference: '1834', name: 'Sitsit', start: '2026-12-01', due: '2026-12-10', status: 'unchecked' },
    ]);
  });

  it('saves neither when one of them is wrong, and tells every error at once', () => {
    expect(saveEventWithRef(empty, { reference: '1835', name: '' }, { ...input, name: '', due: 'x' }, () => 'new')).toEqual({
      ok: false,
      errors: {
        newReference: 'Tarkistenumero ei täsmää – tarkista viite kirjanpidosta. Tarkoititko 1834?',
        newName: 'Anna vakioviitteelle nimi.',
        name: 'Anna tapahtumalle nimi.',
        due: 'Tarkista eräpäivä.',
      },
    });
    expect(saveEventWithRef(empty, { reference: '1834', name: 'Juhlat' }, { ...input, start: '' }, () => 'new')).toEqual({
      ok: false,
      errors: { start: 'Anna aloituspäivä.' },
    });
  });

  it('without a new reference saves the event under the chosen one', () => {
    expect(saveEventWithRef(empty, null, input, () => 'new')).toEqual({ ok: false, errors: { reference: 'Anna vakioviite.' } });
    const d = { ...empty, refs: [{ reference: '1834', name: 'Juhlat', archived: false }] };
    expect(saveEventWithRef(d, null, { ...input, reference: '1834' }, () => 'new')).toMatchObject({ ok: true, id: 'new' });
  });
});
