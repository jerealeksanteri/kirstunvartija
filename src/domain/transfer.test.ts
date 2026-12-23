import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../texts';
import { DEFAULT_BOOKKEEPING } from './bookkeeping/settings';
import type { Catalogue, EventItem, LinkItem, StandardRef } from './catalogue';
import { emptyData, type AppData } from './data';
import { saveLink } from './links';
import { validateDraft } from './payment';
import { parseSettings, toSettingsFile, validateSettings } from './settings';
import { defaultTaxman } from './taxman/settings';
import { importMessage, isNewerFile, mergeCatalogue, parseCatalogue } from './transfer';

afterEach(() => setLanguage('fi'));

const salesPoints = [{ id: 'sp1', label: 'Tapahtumat', number: '12345' }];
const settings = validateSettings({
  organisation: { name: 'Esimerkkiyhdistys ry', iban: 'FI21 1234 5600 0007 85', bic: '' },
  salesPoints,
  accent: 'violetti',
  template: null,
  bookkeeping: DEFAULT_BOOKKEEPING,
  taxman: defaultTaxman(salesPoints),
}).settings!;

const URL_ = 'https://mobilepay.fi/Yrityksille/Maksulinkki/maksulinkki-vastaus?phone=12345&amount=15&comment=1834&lock=1';

const ref = (over: Partial<StandardRef> = {}): StandardRef => ({ reference: '1834', name: 'Pikkujoulut', archived: false, ...over });
const event = (over: Partial<EventItem> = {}): EventItem => ({
  id: 'e27', reference: '1834', name: 'Pikkujoulut 2027', start: '2027-11-01', due: '2027-11-30', status: 'unchecked', ...over,
});
const link = (over: Partial<LinkItem> = {}): LinkItem => ({
  id: 'l1', eventId: 'e27', reference: null, label: '', due: '', url: URL_, phone: '12345', amountCents: 1500, lock: true, savedAt: 10, ...over,
});

/** Every kind of row, with everything Maksuvalvonta keeps. */
const full: AppData = {
  settings,
  refs: [ref(), ref({ reference: '1847', name: 'Jäsenmaksut', archived: true }), ref({ reference: '1235', name: 'Väärä tarkiste' })],
  events: [
    // Moved from the old version without a start.
    event({ id: 'e26', name: 'Pikkujoulut 2026', start: '', due: '2026-11-30', status: 'checked' }),
    event(),
    event({ id: 'e28', name: 'Pikkujoulut 2028', start: '2028-11-01', due: '' }),
  ],
  links: [
    link({ id: 'l4', eventId: null, label: 'Lahjoitus', due: '2027-12-31', url: 'https://mobilepay.fi/?phone=12345&amount=5', amountCents: 500, lock: false, savedAt: 40 }),
    link({ id: 'l3', eventId: null, reference: '1847', label: 'Jäsenmaksu', savedAt: 30 }),
    link({ id: 'l2', eventId: 'e26', label: 'Vanha nimi', savedAt: 20 }),
    link(),
  ],
  taxman: {
    version: 1,
    decisions: {
      e27: [
        { type: 'assign', paymentId: 'mp:sale:abc', registrantId: 'testi.asiakas@example.com' },
        { type: 'resolvePayment', paymentId: 'mp:sale:def', note: 'Testi Asiakas maksoi' },
      ],
    },
    mappings: { e27: { roles: { Sähköposti: 'email' }, prices: {}, pricesConfirmed: false, suggested: {} } },
  },
  used: [{ paymentId: 'mp:sale:ghi', eventId: 'e26' }],
  debts: [
    {
      id: 'd1', eventId: 'e26', registrantId: 'liisa@example.com', name: 'Liisa Velallinen', email: 'liisa@example.com',
      amountCents: 1500, note: 'soitettu', created: '2027-01-02', contacts: [],
    },
  ],
};

/** What JSON gives back of the exported file. */
const exported = (c: Catalogue): Record<string, unknown> => JSON.parse(JSON.stringify(toSettingsFile(settings, c)));
const parsed = (file: unknown) => parseCatalogue(file)!;
const catalogue = ({ refs, events, links }: Catalogue): Catalogue => ({ refs, events, links });

/** A version 4 file with these rows, whatever they are. */
const fileOf = (rows: { refs?: unknown; events?: unknown; links?: unknown }): unknown => ({
  ...exported(emptyData()),
  standardRefs: rows.refs ?? [ref()],
  events: rows.events ?? [event()],
  links: rows.links ?? [],
});

describe('the transfer file', () => {
  it('export and import give the same vakioviitteet, events and links', () => {
    const { catalogue: read, invalid } = parsed(exported(full));
    expect(invalid).toBe(0);
    const { data, report } = mergeCatalogue(emptyData(), read);
    expect(data).toEqual({ ...emptyData(), ...catalogue(full) });
    expect(report).toEqual({ refs: 3, events: 3, links: 4, existing: 0 });
  });

  it('the file has nothing from Maksuvalvonta except its settings', () => {
    const text = JSON.stringify(toSettingsFile(settings, full));
    for (const s of ['decisions', 'mappings', 'used', 'mp:sale:', 'testi.asiakas@example.com', 'Testi Asiakas', 'debts', 'Liisa Velallinen', 'liisa@example.com', 'soitettu']) {
      expect(text).not.toContain(s);
    }
    expect(Object.keys(toSettingsFile(settings, full)).sort()).toEqual([
      'accent', 'app', 'bookkeeping', 'events', 'links', 'organisation', 'salesPoints', 'standardRefs', 'taxman', 'template', 'version',
    ]);
  });

  it('an import keeps the collection cases', () => {
    expect(mergeCatalogue(full, parsed(exported(full)).catalogue).data.debts).toBe(full.debts);
  });

  it.each([1, 2, 3])('a version %i file has only settings', (version) => {
    const { standardRefs: _refs, events: _events, links: _links, ...old } = exported(full);
    const file = { ...old, version };
    expect(parseCatalogue(file)).toBeNull();
    expect(parseSettings(file)?.organisation).toEqual(settings.organisation);
  });

  it('what is no file of the app has no catalogue', () => {
    for (const file of [null, 'text', 4, [], {}]) expect(parseCatalogue(file)).toBeNull();
  });

  it('only a file from a later version of the app is newer', () => {
    expect(isNewerFile({ ...exported(full), version: 5 })).toBe(true);
    for (const app of ['another-app', undefined]) expect(isNewerFile({ ...exported(full), app, version: 5 })).toBe(false);
    expect(isNewerFile(exported(full))).toBe(false);
    for (const file of [null, 'text', {}, { version: 3 }, { version: 'x' }]) expect(isNewerFile(file)).toBe(false);
  });
});

describe('parseCatalogue', () => {
  const invalidRef = { refs: [ref(), ref({ reference: '1847' })], events: [] };

  it.each([
    ['no name', { name: '  ' }],
    ['a name that is not text', { name: 5 }],
    ['no number', { reference: '' }],
    ['only zeros', { reference: '000' }],
    ['letters in the number', { reference: '18a47' }],
    ['a number that is not text', { reference: 1847 }],
    ['over 20 digits', { reference: '1'.repeat(21) }],
    ['archived that is not a boolean', { archived: 1 }],
  ])('leaves out and counts a vakioviite with %s', (_, over) => {
    const read = parsed(fileOf({ ...invalidRef, refs: [ref(), { ...ref({ reference: '1847' }), ...over }] }));
    expect(read.catalogue.refs).toEqual([ref()]);
    expect(read.invalid).toBe(1);
  });

  it.each([
    ['an impossible start', { start: '2027-02-30' }],
    ['an impossible due date', { due: '2027-11-31' }],
    ['a start after the due date', { start: '2027-12-01' }],
    ['no dates', { start: '', due: '' }],
    ['a start that is not text', { start: null }],
    ['no name', { name: ' ' }],
    ['an unknown reference', { reference: '1847' }],
    ['no id', { id: '' }],
    ['an id that is not text', { id: 7 }],
    ['an unknown status', { status: 'done' }],
  ])('leaves out and counts an event with %s', (_, over) => {
    const read = parsed(fileOf({ events: [{ ...event(), ...over }] }));
    expect(read.catalogue.events).toEqual([]);
    expect(read.invalid).toBe(1);
  });

  it.each([
    ['a link to another website', { url: 'https://example.com/?phone=12345&amount=15' }],
    ['a link that only looks like MobilePay', { url: 'https://mobilepay.fi.example.com/' }],
    ['a link to a site whose name ends the same', { url: 'https://notmobilepay.fi/' }],
    ['a link without encryption', { url: 'http://mobilepay.fi/' }],
    ['a link that runs code', { url: 'javascript:void(0)//mobilepay.fi/' }],
    ['a link with a user name', { url: 'https://user@mobilepay.fi/' }],
    ['a link with a password', { url: 'https://user:pass@mobilepay.fi/' }],
    ['a link with a port', { url: 'https://mobilepay.fi:8443/' }],
    ['a link with the usual port written out', { url: 'https://mobilepay.fi:443/' }],
    ['a link that programs read in different ways', { url: 'https://mobilepay.fi\\@example.com/' }],
    ['a link with a line break', { url: 'https://mobilepay.fi/\n?phone=12345' }],
    ['a link that is no address', { url: 'mobilepay' }],
    ['a link whose address is not text', { url: null }],
    ['a link whose event is not in the file', { eventId: 'gone' }],
    ['a link whose vakioviite is not in the file', { eventId: null, reference: '1847' }],
    ['a link with both an event and a vakioviite', { reference: '1834' }],
    ['a link without a target field', { eventId: undefined }],
    ['a link with a fractional amount', { amountCents: 10.5 }],
    ['a link with no amount', { amountCents: 0 }],
    ['a link with a negative amount', { amountCents: -100 }],
    ['a link with an impossibly large amount', { amountCents: 1e300 }],
    ['a link with an amount as text', { amountCents: '1500' }],
    ['a link with a wrong sales point number', { phone: '123' }],
    ['a link with a number that is not text', { phone: 12345 }],
    ['a link with an impossible due date', { eventId: null, due: '2027-02-30' }],
    ['a link with a label that is not text', { label: {} }],
    ['a link with a lock that is not a boolean', { lock: 'false' }],
    ['a link with an impossible save time', { savedAt: 1.5 }],
    ['a link without an id', { id: '' }],
  ])('leaves out and counts %s', (_, over) => {
    // An address without a number and an amount, so that only the tested value is wrong.
    const read = parsed(fileOf({ links: [link({ id: 'ok' }), { ...link({ url: 'https://mobilepay.fi/' }), ...over }] }));
    expect(read.catalogue.links.map((l) => l.id)).toEqual(['ok']);
    expect(read.invalid).toBe(1);
  });

  it.each([
    ['another number', 'phone=99999&amount=15'],
    ['another amount', 'phone=12345&amount=900'],
    ['another amount by one cent', 'phone=12345&amount=15.01'],
    ['the number twice', 'phone=12345&amount=15&phone=12345'],
    ['the amount twice, in other letters', 'phone=12345&amount=15&AMOUNT=900'],
    ['another number in other letters', 'Phone=99999&amount=15'],
    ['an encoded name', '%70hone=99999&amount=15'],
    ['an empty amount', 'phone=12345&amount='],
    ['an amount that is no plain number', 'phone=12345&amount=1.5e1'],
    ['an amount with a comma', 'phone=12345&amount=15,00'],
    ['an amount with a sign', 'phone=12345&amount=%2B15'],
    ['a fraction of a cent more', 'phone=12345&amount=15.001'],
  ])('leaves out and counts a link whose address asks for %s', (_, query) => {
    const read = parsed(fileOf({ links: [link({ url: `https://mobilepay.fi/?${query}` })] }));
    expect(read.catalogue.links).toEqual([]);
    expect(read.invalid).toBe(1);
  });

  it.each(['', '?phone=12345', '?amount=15', '?amount=15.0&phone=12345', '?PHONE=12345&Amount=15.00', '?phone=12345&amount=15&comment=1847'])(
    'accepts an address that agrees with the row or does not tell: %s',
    (query) => {
      expect(parsed(fileOf({ links: [link({ url: `https://mobilepay.fi/${query}` })] })).invalid).toBe(0);
    },
  );

  it.each(['15', '0,01', '0,29', '1,1', '8,20', '19,99', '1 250,50', '4503599627370,49'])('accepts the links the app makes, also the older ones: %s €', (amount) => {
    const { payment } = validateDraft({ phone: '12345', customPhone: false, amount, event: '', due: '', reference: '1834', lock: true });
    const saved = saveLink<Catalogue>({ refs: [ref()], events: [event()], links: [] }, { kind: 'event', eventId: 'e27' }, payment!, 1, () => 'l1');
    if (!saved.ok) throw new Error(saved.error);
    const made = saved.data.links[0]!;
    const older = { ...made, id: 'l2', url: `https://qr.mobilepay.fi/box/${new URL(made.url).search}` };
    const read = parsed(fileOf({ links: [made, older] }));
    expect(read.invalid).toBe(0);
    expect(read.catalogue.links).toEqual([made, older]);
  });

  it('accepts the older address https://qr.mobilepay.fi/', () => {
    const url = 'https://qr.mobilepay.fi/box/?phone=12345&amount=15&comment=01834';
    const read = parsed(fileOf({ links: [link({ url })] }));
    expect(read).toMatchObject({ invalid: 0, catalogue: { links: [{ url }] } });
  });

  it('reads the texts as typed ones', () => {
    const { catalogue: read, invalid } = parsed(fileOf({
      refs: [ref({ reference: '0 1834', name: ' Pikku\ud800 ' })],
      events: [event({ reference: '01834', name: ' Joulu ' })],
      links: [link({ eventId: null, reference: '18 34', label: ' Osallistuminen ' })],
    }));
    expect(invalid).toBe(0);
    expect(read.refs[0]).toEqual(ref({ name: 'Pikku\ufffd' }));
    expect(read.events[0]).toMatchObject({ reference: '1834', name: 'Joulu' });
    expect(read.links[0]).toMatchObject({ reference: '1834', label: 'Osallistuminen' });
  });

  it('the second row with the same id is invalid', () => {
    const read = parsed(fileOf({
      refs: [ref(), ref({ reference: '01834', name: 'Toinen' })],
      // The database would store the last two ids as the same text.
      events: [event(), event({ start: '2026-11-01' }), event({ id: 'x\ud800', start: '2025-11-01' }), event({ id: 'x\ud801', start: '2024-11-01' })],
      links: [link(), link({ amountCents: 2000 })],
    }));
    expect(read.catalogue.refs).toEqual([ref()]);
    expect(read.catalogue.events.map((e) => [e.id, e.start])).toEqual([['e27', '2027-11-01'], ['x\ufffd', '2025-11-01']]);
    expect(read.catalogue.links).toEqual([link()]);
    expect(read.invalid).toBe(4);
  });

  it('two events of a reference cannot start on the same day', () => {
    const read = parsed(fileOf({ events: [event(), event({ id: 'x' })] }));
    expect(read.catalogue.events).toEqual([event()]);
    expect(read.invalid).toBe(1);
  });

  it('counts the event and its links when the vakioviite is invalid', () => {
    const read = parsed(fileOf({ refs: [ref({ name: '' })], links: [link(), link({ id: 'l2' })] }));
    expect(read).toEqual({ catalogue: { refs: [], events: [], links: [] }, invalid: 4 });
  });

  it('counts a list that is something else, and rows that are no objects', () => {
    expect(parsed(fileOf({ refs: {}, events: 'x', links: 5 })).invalid).toBe(3);
    expect(parsed(fileOf({ refs: [null, 'x', []], events: [3], links: [undefined] })).invalid).toBe(5);
  });

  it.each(['__proto__', 'constructor', 'toString'])('does not take the id %s, which every object has', (id) => {
    const file = JSON.parse(JSON.stringify(fileOf({ events: [event(), event({ id, start: '2026-11-01' })], links: [link(), link({ id: 'l2', eventId: id })] })));
    const read = parsed(file);
    expect(read.catalogue).toMatchObject({ events: [{ id: 'e27' }], links: [{ id: 'l1' }] });
    expect(read.invalid).toBe(2);
  });

  it('prototype keys in a row do no harm', () => {
    const row = JSON.stringify(ref()).replace('{', '{"__proto__":{"polluted":true},');
    const read = parsed(fileOf({ refs: [JSON.parse(row)], events: [] }));
    expect(read.catalogue.refs).toEqual([ref()]);
    expect('polluted' in {}).toBe(false);
  });
});

describe('mergeCatalogue', () => {
  it('importing the same file twice adds nothing', () => {
    const file = parsed(exported(full)).catalogue;
    const once = mergeCatalogue(emptyData(), file).data;
    const twice = mergeCatalogue(once, file);
    expect(twice.data).toEqual(once);
    expect(twice.report).toEqual({ refs: 0, events: 0, links: 0, existing: 10 });
  });

  it('what is already here is never changed', () => {
    const file: Catalogue = {
      refs: [ref({ name: 'Uusi nimi', archived: true })],
      events: [event({ name: 'Uusi nimi', start: '2027-10-01', due: '2027-10-31', status: 'checked' })],
      links: [link({ label: 'Uusi', amountCents: 2000, savedAt: 99 })],
    };
    const here: AppData = { ...full, refs: [ref()], events: [event()], links: [link()] };
    const { data, report } = mergeCatalogue(here, file);
    expect(data).toEqual(here);
    expect(report).toEqual({ refs: 0, events: 0, links: 0, existing: 3 });
  });

  it("the same event with another id takes the file's new links", () => {
    const here = { refs: [ref()], events: [event()], links: [link()] };
    const added = link({ id: 'l9', eventId: 'x', url: `${URL_}&x=1` });
    const { data, report } = mergeCatalogue(here, { refs: [ref()], events: [event({ id: 'x', name: 'Toinen nimi' })], links: [added] });
    expect(data.events).toEqual([event()]);
    expect(data.links).toEqual([link(), { ...added, eventId: 'e27' }]);
    expect(report).toEqual({ refs: 0, events: 0, links: 1, existing: 2 });
  });

  it('two events without a start are the same on the same reference', () => {
    const old = event({ start: '' });
    const { data } = mergeCatalogue({ refs: [ref()], events: [old], links: [] }, { refs: [ref()], events: [event({ id: 'x', start: '' })], links: [] });
    expect(data.events).toEqual([old]);
  });

  it('the same start on another reference is another event', () => {
    const other = event({ id: 'x', reference: '1847' });
    const { data } = mergeCatalogue(
      { refs: [ref()], events: [event()], links: [] },
      { refs: [ref({ reference: '1847' })], events: [other], links: [] },
    );
    expect(data.events).toEqual([event(), other]);
  });

  it('the same link in the same target is not added again under another id', () => {
    const none = link({ id: 'a', eventId: null, label: 'Lahjoitus', due: '2027-12-31' });
    const direct = link({ id: 'b', eventId: null, reference: '1847', label: 'Jäsenmaksu' });
    const here = { refs: [ref(), ref({ reference: '1847' })], events: [event()], links: [link(), none, direct] };
    const again = here.links.map((l) => ({ ...l, id: `${l.id}-2` }));
    const same = mergeCatalogue(here, { ...here, links: again });
    expect(same.data).toEqual(here);
    expect(same.report).toMatchObject({ links: 0, existing: 6 });
    // Without an event another name or due date makes another link.
    const renamed = [{ ...again[1]!, label: 'Muu' }, { ...again[2]!, due: '2027-12-31' }];
    expect(mergeCatalogue(here, { ...here, links: renamed }).report.links).toBe(2);
  });

  it('direct links are kept even when the reference has events here', () => {
    const here = { refs: [ref()], events: [event()], links: [link()] };
    const direct = link({ id: 'd', eventId: null, reference: '1834', label: 'Pikkujoulut' });
    const { data, report } = mergeCatalogue(here, { refs: [ref()], events: [], links: [direct] });
    expect(data.links).toEqual([link(), direct]);
    expect(report.links).toBe(1);
  });

  it('keeps two links of the file that differ only by their old names', () => {
    const file = { refs: [ref()], events: [event()], links: [link(), link({ id: 'l2', label: 'Vanha nimi' })] };
    expect(mergeCatalogue(emptyData(), file).data.links).toEqual(file.links);
  });
});

describe('importMessage', () => {
  it.each([
    [{ refs: 2, events: 3, links: 5, existing: 4 }, 0, 'Lisättiin 2 vakioviitettä, 3 tapahtumaa ja 5 linkkiä. 4 oli jo olemassa.'],
    [{ refs: 1, events: 1, links: 1, existing: 1 }, 1, 'Lisättiin 1 vakioviite, 1 tapahtuma ja 1 linkki. 1 oli jo olemassa. 1 virheellinen rivi jätettiin pois.'],
    [{ refs: 0, events: 0, links: 0, existing: 0 }, 2, 'Lisättiin 0 vakioviitettä, 0 tapahtumaa ja 0 linkkiä. 0 oli jo olemassa. 2 virheellistä riviä jätettiin pois.'],
  ])('tells what was added: %j, %i invalid', (report, invalid, text) => {
    expect(importMessage(report, invalid)).toBe(text);
  });
});

describe('the language of the app', () => {
  /** Every key and every value in the file, at any depth. */
  const contents = (x: unknown): unknown[] =>
    typeof x === 'object' && x !== null ? [...(Array.isArray(x) ? [] : Object.keys(x)), ...Object.values(x).flatMap(contents)] : [x];

  it('is not in the transfer file, which is the same in both', () => {
    const finnish = exported(full);
    setLanguage('en');
    const english = exported(full);
    expect(english).toEqual(finnish);
    expect(Object.keys(english)).toEqual([
      'app', 'version', 'organisation', 'salesPoints', 'accent', 'template', 'bookkeeping', 'taxman', 'standardRefs', 'events', 'links',
    ]);
    expect(contents(english).filter((x) => typeof x === 'string' && /^(fi|en|lang|language|kieli|mph-lang)$/i.test(x))).toEqual([]);
  });

  it('changes nothing that is read from a file', () => {
    const finnish = parsed(exported(full));
    setLanguage('en');
    expect(parsed(exported(full))).toEqual(finnish);
  });

  it('counts in English what was added', () => {
    setLanguage('en');
    expect(importMessage({ refs: 1, events: 2, links: 1, existing: 1 }, 2)).toBe(
      'Added 1 standard reference, 2 events and 1 link. 1 was already here. 2 invalid rows were left out.',
    );
  });
});
