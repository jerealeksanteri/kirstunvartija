import { describe, expect, it } from 'vitest';
import { DEFAULT_BOOKKEEPING } from '../bookkeeping/settings';
import { emptyData } from '../data';
import { parseSettings, toSettingsFile, validateSettings } from '../settings';
import { defaultTaxman } from '../taxman/settings';
import { mergeCatalogue, parseCatalogue } from '../transfer';
import { hasLegacy, migrateLegacy, migrationNotice, UNREADABLE, type LegacyRaw } from './migrate';

const URL_ = 'https://qr.mobilepay.fi/box/?phone=12345&amount=15&comment=1834&lock=1';

/** A link as the old app stored it. */
const old = (over: Record<string, unknown> = {}) => ({
  id: 'l1',
  url: URL_,
  phone: '12345',
  amount: 15,
  reference: '1834',
  event: 'Pikkujoulut',
  due: '2026-11-30',
  lock: true,
  savedAt: 1,
  start: '2026-11-01',
  status: 'unchecked',
  ...over,
});

const salesPoints = [{ id: 'sp1', label: 'Tapahtumat', number: '12345' }];
const settings = {
  organisation: { name: 'Esimerkkiyhdistys ry', iban: 'FI21 1234 5600 0007 85', bic: '' },
  salesPoints,
  accent: 'violetti',
  template: null,
  bookkeeping: DEFAULT_BOOKKEEPING,
  taxman: defaultTaxman(salesPoints),
};

const ids = () => {
  let n = 0;
  return () => `new${++n}`;
};

const migrate = (over: Partial<LegacyRaw>) =>
  migrateLegacy({ settings: undefined, links: undefined, taxman: undefined, ...over }, ids());

const state = (decisions: unknown = {}, mappings: unknown = {}) => ({ version: 1, decisions, mappings });

const assign = { type: 'assign', paymentId: 'p1', registrantId: 'r1' };
const resolve = { type: 'resolvePayment', paymentId: 'p2', note: 'Käteinen' };
const mapping = { roles: { Sähköposti: 'email' }, prices: {}, pricesConfirmed: false, suggested: {} };

describe('migrateLegacy: links', () => {
  it('makes one event of the links that share a reference', () => {
    const { data, report } = migrate({
      links: [
        old({ id: 'a', event: 'Pikkujoulut', due: '2026-11-30', start: '2026-11-05', savedAt: 3 }),
        old({ id: 'b', event: 'Pikkujoulut', due: '', savedAt: 2 }),
        old({ id: 'c', event: 'Pikkujoulu', due: '2026-12-01', start: '2026-11-05', savedAt: 1 }),
      ],
    });
    expect(data.refs).toEqual([{ reference: '1834', name: 'Pikkujoulut', archived: false }]);
    expect(data.events).toEqual([
      { id: 'new1', reference: '1834', name: 'Pikkujoulut', start: '2026-11-01', due: '2026-12-01', status: 'unchecked' },
    ]);
    expect(data.links.map((l) => [l.id, l.eventId, l.reference, l.label, l.due])).toEqual([
      ['a', 'new1', null, '', ''],
      ['b', 'new1', null, '', ''],
      ['c', 'new1', null, 'Pikkujoulu', ''],
    ]);
    expect(report).toEqual({
      refs: 1, events: 1, links: 3, skipped: 0, skippedRefs: [], skippedUnnamed: 0, settingsLost: false,
    });
  });

  it('two years on one reference stay one event', () => {
    const { data } = migrate({
      links: [
        old({ id: 'a', start: '2025-11-01', due: '2025-11-30' }),
        old({ id: 'b', start: '2026-11-01', due: '2026-11-30' }),
      ],
    });
    expect(data.events).toHaveLength(1);
    expect(data.events[0]).toMatchObject({ start: '2025-11-01', due: '2026-11-30' });
  });

  it.each([
    [['checked', 'checked'], 'checked'],
    [['checked', 'unchecked'], 'unchecked'],
  ])('an event is checked only when all of its links were: %j', (statuses, expected) => {
    const { data } = migrate({ links: statuses.map((status, i) => old({ id: `l${i}`, status })) });
    expect(data.events[0]!.status).toBe(expected);
  });

  it('links with a reference but no due date go directly under the vakioviite', () => {
    const { data } = migrate({
      links: [
        old({ id: 'a', reference: '18 47', event: 'Jäsenmaksu', due: '', savedAt: 3 }),
        old({ id: 'b', reference: '1847', event: 'Jäsenmaksu', due: '', savedAt: 2 }),
        old({ id: 'c', reference: '01847', event: 'Kannatusmaksu', due: '', savedAt: 1 }),
      ],
    });
    expect(data.refs).toEqual([{ reference: '1847', name: 'Jäsenmaksu', archived: false }]);
    expect(data.events).toEqual([]);
    expect(data.links.map((l) => [l.eventId, l.reference, l.label, l.due])).toEqual([
      [null, '1847', 'Jäsenmaksu', ''],
      [null, '1847', 'Jäsenmaksu', ''],
      [null, '1847', 'Kannatusmaksu', ''],
    ]);
  });

  it('links without a reference stay without one', () => {
    const { data } = migrate({
      links: [old({ id: 'a', reference: '', event: 'Lahjoitus', savedAt: 2 }), old({ id: 'b', reference: '000', due: '' })],
    });
    expect(data.refs).toEqual([]);
    expect(data.events).toEqual([]);
    expect(data.links.map((l) => [l.eventId, l.reference, l.label, l.due])).toEqual([
      [null, null, 'Lahjoitus', '2026-11-30'],
      [null, null, 'Pikkujoulut', ''],
    ]);
  });

  it('a reference without a valid check digit still moves', () => {
    expect(migrate({ links: [old({ reference: '1235' })] }).data.refs[0]!.reference).toBe('1235');
  });

  it('keeps the url exactly', () => {
    const url = 'https://qr.mobilepay.fi/box/?phone=12345&amount=15&comment=01834';
    const { data } = migrate({ links: [old({ url, reference: '01834' })] });
    expect(data.links[0]!.url).toBe(url);
  });

  it('gives a new id to links that share one', () => {
    const { data } = migrate({ links: [old({ id: 'new1' }), old({ id: 'new1' }), old({ id: '' })] });
    expect(data.links).toHaveLength(3);
    const all = [...data.links.map((l) => l.id), ...data.events.map((e) => e.id)];
    expect(new Set(data.links.map((l) => l.id)).size).toBe(3);
    expect(new Set(all).size).toBe(all.length);
  });

  it('survives odd numbers', () => {
    const { data, report } = migrate({
      links: [
        old({ id: 'a', savedAt: 1.5, amount: 12.34 }),
        old({ id: 'b', reference: '1847', amount: 1e300 }),
        old({ id: 'c', reference: '1850', savedAt: 1e300, start: undefined, due: '' }),
      ],
    });
    expect(data.links.map((l) => [l.id, l.savedAt, l.amountCents])).toEqual([
      ['a', 1, 1234],
      ['c', 0, 1500],
    ]);
    expect(report).toMatchObject({ skipped: 1, skippedRefs: ['1847'], skippedUnnamed: 0 });
  });

  it('leaves a start that is not a date empty', () => {
    // A save time outside the calendar, and no due date to fall back on.
    const odd = old({ id: 'a', start: undefined, savedAt: 1e16, due: '' });
    const start = (other: string) => migrate({ links: [odd, old({ id: 'b', start: other })] }).data.events[0]!.start;
    expect(start('2026-11-01')).toBe('2026-11-01');
    expect(start('')).toBe('');
    expect(migrate({ links: [old({ start: '2026-99-99' })] }).data.events[0]!.start).toBe('');
  });

  it('a start after the due date becomes the due date', () => {
    // Version 1.3.0 saved an empty start as the day of saving, also when the due date had passed.
    const { data } = migrate({
      links: [
        old({ id: 'a', due: '2026-11-30', start: '2026-12-23' }),
        old({ id: 'b', reference: '1847', due: '2026-11-30', start: '2026-11-30' }),
        // The dates of the event come from all of its links.
        old({ id: 'c', reference: '1850', due: '2026-11-30', start: '2026-12-23' }),
        old({ id: 'd', reference: '1850', due: '2027-01-31', start: '2027-02-01' }),
      ],
    });
    expect(data.events.map((e) => [e.reference, e.start, e.due])).toEqual([
      ['1834', '2026-11-30', '2026-11-30'],
      ['1847', '2026-11-30', '2026-11-30'],
      ['1850', '2026-12-23', '2027-01-31'],
    ]);
  });

  it('leaves the start alone when the due date is no date', () => {
    const { data } = migrate({ links: [old({ due: '2026', start: '2026-12-23' })] });
    expect(data.events[0]).toMatchObject({ start: '2026-12-23', due: '2026' });
  });

  it('what was moved goes through an export and an import unchanged', () => {
    const url = (amount: string, comment = '') => `https://mobilepay.fi/?phone=12345&amount=${amount}${comment}`;
    const { data } = migrate({
      links: [
        old({ id: 'a', url: url('15', '&comment=1834&lock=1'), start: '2026-12-23', savedAt: 6 }),
        old({ id: 'b', url: url('12.50', '&comment=1834&lock=1'), amount: 12.5, event: 'Pikkujoulu', start: '2026-12-24', savedAt: 5 }),
        old({ id: 'c', url: url('15', '&comment=1847&lock=1'), reference: '1847', start: '', savedAt: 4 }),
        old({ id: 'd', url: url('15', '&comment=1850&lock=1'), reference: '1850', due: '', start: '2026-12-23', savedAt: 3 }),
        old({ id: 'e', url: url('5'), amount: 5, reference: '', due: '2026-11-30', start: '2026-12-23', lock: false, savedAt: 2 }),
      ],
    });
    const file: unknown = JSON.parse(JSON.stringify(toSettingsFile(validateSettings(parseSettings(settings)!).settings!, data)));
    const { catalogue, invalid } = parseCatalogue(file)!;
    expect(invalid).toBe(0);
    expect(mergeCatalogue(emptyData(), catalogue).data).toEqual(data);
  });
});

/** The events are those the old version showed, also when a link of theirs cannot be moved. */
describe('migrateLegacy: events of rows that cannot all be moved', () => {
  const tooBig = { id: 'big', amount: 1e300 };

  it('an unchecked link that is left out keeps the event unchecked', () => {
    const { data } = migrate({ links: [old({ ...tooBig }), old({ status: 'checked' })] });
    expect(data.events[0]!.status).toBe('unchecked');
  });

  it('the event and its decisions survive when only a left-out link had a due date', () => {
    const { data, report } = migrate({
      links: [old({ ...tooBig }), old({ due: '' })],
      taxman: state({ '1834': [assign] }),
    });
    expect(data.events).toHaveLength(1);
    const id = data.events[0]!.id;
    expect(data.links.map((l) => l.eventId)).toEqual([id]);
    expect(data.taxman.decisions).toEqual({ [id]: [assign] });
    expect(report).toMatchObject({ skipped: 1, skippedRefs: ['1834'] });
  });

  it('keeps an event whose links are all left out', () => {
    const { data, report } = migrate({ links: [old({ ...tooBig })], taxman: state({ '1834': [assign] }) });
    expect(report).toMatchObject({ refs: 1, events: 1, links: 0, skipped: 1 });
    expect(Object.keys(data.taxman.decisions)).toEqual([data.events[0]!.id]);
  });

  it.each([
    [1e300, 5],
    [5.9, 5.1],
  ])('takes the name from the newest link by the save time as it was: %d over %d', (newer, older) => {
    const { data } = migrate({
      links: [old({ id: 'a', event: 'Uudempi', savedAt: newer }), old({ id: 'b', event: 'Vanhempi', savedAt: older })],
    });
    expect(data.events[0]!.name).toBe('Uudempi');
  });
});

describe('migrateLegacy: decisions and mappings', () => {
  it('moves decisions and mappings under the event', () => {
    const { data, report } = migrate({
      links: [old()],
      taxman: state({ '1834': [resolve, assign] }, { '1834': mapping }),
    });
    const id = data.events[0]!.id;
    expect(data.taxman).toEqual({ version: 1, decisions: { [id]: [resolve, assign] }, mappings: { [id]: mapping } });
    expect(data.used).toEqual([]);
    expect(report.skipped).toBe(0);
  });

  it('leaves out decisions of references that no longer exist', () => {
    const { data, report } = migrate({
      links: [old()],
      taxman: state({ '1847': [assign] }, { '1847': mapping }),
    });
    expect(data.taxman).toEqual(state());
    expect(report).toMatchObject({ skipped: 0, skippedRefs: [] });
  });

  it('names the vakioviite whose decisions and mapping lose their event', () => {
    const { report } = migrate({
      links: [old({ reference: '1847', due: '' })],
      taxman: state({ '1847': [assign, resolve] }, { '1847': mapping }),
    });
    expect(report).toMatchObject({ skipped: 3, skippedRefs: ['1847'], skippedUnnamed: 0 });
  });

  it('names the vakioviite of a damaged link, decision or mapping', () => {
    const { report } = migrate({
      links: [old({ reference: '01834', url: 5 }), old({ id: 'b', reference: '1847' })],
      taxman: state({ '1847': [{ type: 'nope' }] }),
    });
    expect(report).toMatchObject({ skipped: 2, skippedRefs: ['1834', '1847'], skippedUnnamed: 0 });
    expect(migrate({ links: [old()], taxman: state({ '1834': 'x' }, { '1834': 7 }) }).report)
      .toMatchObject({ skipped: 2, skippedRefs: ['1834'], skippedUnnamed: 0 });
  });

  it('counts the decisions of a reference that only a damaged link has', () => {
    const { report } = migrate({ links: [old({ url: 5 })], taxman: state({ '1834': [assign] }) });
    expect(report).toMatchObject({ skipped: 2, skippedRefs: ['1834'], skippedUnnamed: 0 });
  });

  it('leaves damaged decisions and mappings of an unused reference uncounted', () => {
    const taxman = state({ '1847': [{ type: 'nope' }], '1850': 'x' }, { '1847': 7 });
    expect(migrate({ links: [old()], taxman }).report).toMatchObject({ skipped: 0, skippedRefs: [] });
    expect(migrate({ links: [null], taxman }).report)
      .toMatchObject({ skipped: 4, skippedRefs: ['1847', '1850'], skippedUnnamed: 1 });
  });

  it('leaves decisions under a key without digits uncounted when every link row was readable', () => {
    const { report } = migrate({ links: [old({ reference: '' })], taxman: state({ abc: [assign] }, { abc: mapping }) });
    expect(report).toMatchObject({ skipped: 0, skippedUnnamed: 0 });
  });

  it('names a vakioviite once, in number order', () => {
    const { report } = migrate({
      links: [old({ reference: '1834', url: 5 }), old({ reference: '987', url: 5 }), old({ reference: '1834', url: 5 })],
    });
    expect(report).toMatchObject({ skipped: 3, skippedRefs: ['987', '1834'], skippedUnnamed: 0 });
  });

  it('only counts a row whose reference cannot be read', () => {
    const { report } = migrate({
      links: [null, 7, { url: 5, reference: 'Testi Asiakas' }, { url: 5, reference: '1'.repeat(21) }],
    });
    expect(report).toMatchObject({ skipped: 4, skippedRefs: [], skippedUnnamed: 4 });
  });

  it('names decisions that lose their event because the links are unreadable', () => {
    const { report } = migrate({ links: UNREADABLE, taxman: state({ '1834': [assign] }) });
    expect(report).toMatchObject({ skipped: 2, skippedRefs: ['1834'], skippedUnnamed: 1 });
  });

  it('counts the decisions of an unused reference when a link row cannot be named', () => {
    const { report } = migrate({ links: [null], taxman: state({ '1834': [assign] }) });
    expect(report).toMatchObject({ skipped: 2, skippedRefs: ['1834'], skippedUnnamed: 1 });
  });

  it('keeps one mapping when two keys name the same reference, and counts the other', () => {
    const { data, report } = migrate({
      links: [old()],
      taxman: state({ '1834': [assign], '01834': [resolve] }, { '1834': mapping, '01834': mapping }),
    });
    expect(data.taxman.decisions[data.events[0]!.id]).toEqual([assign, resolve]);
    expect(report).toMatchObject({ skipped: 1, skippedRefs: ['1834'] });
  });
});

describe('migrateLegacy: what cannot be read at all', () => {
  it.each([UNREADABLE, 'text', { a: 1 }])('an unreadable link list is counted, not hidden', (links) => {
    expect(migrate({ links }).report).toMatchObject({ skipped: 1, skippedUnnamed: 1 });
  });

  it.each([UNREADABLE, { version: 2, decisions: {} }, state([assign]), state({}, 'x')])(
    'unreadable decisions are counted as one: %s',
    (taxman) => {
      expect(migrate({ taxman }).report).toMatchObject({ skipped: 1, skippedRefs: [], skippedUnnamed: 1 });
    },
  );

  it('moves usable settings as they are', () => {
    const { data, report } = migrate({ settings });
    expect(data.settings).toEqual(settings);
    expect(report.settingsLost).toBe(false);
  });

  it.each([null, UNREADABLE, { organisation: {} }])('unusable settings are told and the links still move: %s', (bad) => {
    const { data, report } = migrate({ settings: bad, links: [old()] });
    expect(data.settings).toBeNull();
    expect(data.links).toHaveLength(1);
    expect(report).toMatchObject({ settingsLost: true, skipped: 0 });
  });

  it('missing settings are not lost settings', () => {
    expect(migrate({}).report.settingsLost).toBe(false);
  });
});

describe('migrationNotice', () => {
  const clean = { refs: 2, events: 1, links: 3, skipped: 0, skippedRefs: [], skippedUnnamed: 0, settingsLost: false };
  const moved = 'Tiedot siirrettiin: 2 vakioviitettä, 1 tapahtumaa ja 3 linkkiä. Tarkista ne Vakioviitteissä.';

  it.each([
    [clean, moved],
    [
      { ...clean, skipped: 3, skippedRefs: ['1834', '1847'] },
      `${moved} 3 vanhaa tietoa ei voitu siirtää. Tarkista vakioviitteet: 1834, 1847.`,
    ],
    [
      { ...clean, skipped: 3, skippedRefs: ['1834'], skippedUnnamed: 1 },
      `${moved} 3 vanhaa tietoa ei voitu siirtää. Tarkista vakioviitteet: 1834. Vakioviite ei selviä tiedoista: 1 kpl.`,
    ],
    [
      { ...clean, skipped: 2, skippedUnnamed: 2 },
      `${moved} 2 vanhaa tietoa ei voitu siirtää. Vakioviite ei selviä tiedoista: 2 kpl.`,
    ],
    [{ ...clean, settingsLost: true }, `${moved} Vanhoja asetuksia ei voitu lukea. Anna ne uudelleen.`],
  ])('%j', (r, text) => expect(migrationNotice(r)).toBe(text));

  it('never has text from the old rows', () => {
    const { report } = migrate({
      links: [
        old({ url: 5, event: 'Testi Asiakas' }),
        old({ url: 5, reference: 'Testi Asiakas 1847' }),
        old({ url: 5, reference: 'Testi Asiakas' }),
      ],
      taxman: state(
        { 'Testi Asiakas': [{ type: 'resolvePayment', paymentId: 'p1', note: 'Testi Asiakas' }] },
        { '1834': 'Testi Asiakas' },
      ),
    });
    const told = JSON.stringify(report) + migrationNotice(report);
    expect(report.skippedRefs).toEqual(['1834', '1847']);
    expect(told).not.toMatch(/Testi|Asiakas/);
  });
});

it('hasLegacy is false only when all three are missing', () => {
  const none = { settings: undefined, links: undefined, taxman: undefined };
  expect(hasLegacy(none)).toBe(false);
  for (const key of ['settings', 'links', 'taxman'] as const) {
    expect(hasLegacy({ ...none, [key]: null })).toBe(true);
    expect(hasLegacy({ ...none, [key]: UNREADABLE })).toBe(true);
  }
});
