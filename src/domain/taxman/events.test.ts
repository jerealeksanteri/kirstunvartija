import { describe, expect, it } from 'vitest';
import type { EventItem, LinkItem, StandardRef } from '../catalogue';
import { buildEvents, catalogueInputs, downloadRange, otherSalesPoints, reportInstruction } from './events';

const TODAY = '2026-12-15';

const event = (id: string, over: Partial<EventItem> = {}): EventItem => ({
  id, reference: '1834', name: 'Pikkujoulut', start: '2026-11-01', due: '2026-11-30', status: 'unchecked', ...over,
});

const link = (id: string, over: Partial<LinkItem> = {}): LinkItem => ({
  id, eventId: 'e26', reference: null, label: '', due: '', url: `https://example.com/${id}`, phone: '12345',
  amountCents: 1500, lock: true, savedAt: 1, ...over,
});

const ref = (reference: string, archived = false): StandardRef => ({ reference, name: `Viite ${reference}`, archived });

const build = (events: readonly EventItem[], links: readonly LinkItem[] = [], today = TODAY) =>
  buildEvents({ refs: [], events, links }, today);

describe('buildEvents', () => {
  it('takes the name, dates and status from the event, and the prices and sales points from its links', () => {
    const [e] = build([event('e26')], [
      link('a', { amountCents: 2000, phone: '23456' }),
      link('b', { amountCents: 1500 }),
      link('c', { amountCents: 2000 }),
      link('other', { eventId: 'e27', amountCents: 9900, phone: '34567' }),
      link('direct', { eventId: null, reference: '1834', amountCents: 9900, phone: '34567' }),
    ]);
    expect(e).toEqual({
      ...event('e26'),
      title: 'Pikkujoulut',
      label: 'Pikkujoulut (viite 1834)',
      pricesCents: [1500, 2000],
      salesPoints: ['12345', '23456'],
      linkUrl: null,
      selectable: true,
      blockedReason: null,
    });
  });

  it('linkUrl is the newest link url when there is one price', () => {
    const links = [link('a', { savedAt: 5 }), link('b', { savedAt: 9 }), link('c', { savedAt: 7 })];
    expect(build([event('e26')], links)[0]!.linkUrl).toBe('https://example.com/b');
  });

  it('two events on one reference stay two, told apart by their dates', () => {
    const events = build([event('e27', { start: '2027-11-01', due: '2027-11-30' }), event('e26', { status: 'checked' })]);
    expect(events.map((e) => [e.id, e.label, e.title])).toEqual([
      ['e26', 'Pikkujoulut (viite 1834, 1.11.2026–30.11.2026)', 'Pikkujoulut (1.11.2026–30.11.2026)'],
      ['e27', 'Pikkujoulut (viite 1834, 1.11.2027–30.11.2027)', 'Pikkujoulut (1.11.2027–30.11.2027)'],
    ]);
  });

  it('tells first of a missing due date, then of missing links, then of a due date that has not passed', () => {
    const blocked = (over: Partial<EventItem>, links: LinkItem[], today = TODAY) => {
      const [e] = build([event('e26', over)], links, today);
      return [e!.selectable, e!.blockedReason];
    };
    const noDue = 'Ei eräpäivää – lisää eräpäivä Vakioviitteissä.';
    const noLinks = 'Ei maksulinkkejä – tee tapahtumalle linkki, jotta hinta tiedetään.';
    const notYet = 'Eräpäivä ei ole vielä mennyt.';
    expect(blocked({ due: '' }, [])).toEqual([false, noDue]);
    expect(blocked({ due: '' }, [link('a')])).toEqual([false, noDue]);
    expect(blocked({ due: '2027-01-31' }, [])).toEqual([false, noLinks]);
    expect(blocked({}, [])).toEqual([false, noLinks]);
    expect(blocked({}, [link('a')], '2026-11-30')).toEqual([false, notYet]);
    expect(blocked({}, [link('a')], '2026-12-01')).toEqual([true, null]);
  });

  it('a checked event is not selectable and has no reason', () => {
    const [e] = build([event('e26', { status: 'checked', due: '' })]);
    expect(e).toMatchObject({ status: 'checked', selectable: false, blockedReason: null });
  });

  it('orders by due date, none last, then as compareEvents does', () => {
    const events = [
      event('none', { due: '' }),
      event('b', { start: '2026-11-02' }),
      event('a', { start: '2026-11-01' }),
      event('short', { reference: '987' }),
      event('early', { reference: '1847', due: '2026-11-10' }),
    ];
    const ids = ['early', 'short', 'a', 'b', 'none'];
    expect(build(events).map((e) => e.id)).toEqual(ids);
    expect(build([...events].reverse()).map((e) => e.id)).toEqual(ids);
  });
});

describe('downloadRange', () => {
  const links = [link('a'), link('b', { eventId: 'e2' })];
  it('runs from the earliest start of the selected events to today', () => {
    const events = build([event('e26', { start: '2026-11-05' }), event('e2', { reference: '1847', start: '2026-10-20' })], links);
    expect(downloadRange(events, TODAY)).toEqual({ from: '2026-10-20', to: TODAY });
  });
  it('falls back to today when no start is known', () => {
    expect(downloadRange(build([event('e26', { start: '' })], links), TODAY)).toEqual({ from: TODAY, to: TODAY });
  });
});

describe('catalogueInputs', () => {
  const catalogue = {
    refs: [ref('1834'), ref('1847', true), ref('1821')],
    events: [event('e26'), event('e27', { start: '2027-11-01' })],
    links: [
      link('a'),
      link('b', { eventId: 'e27', phone: '23456' }),
      link('c', { eventId: null, reference: '1834', phone: '34567' }),
      link('d', { eventId: null, reference: '1821' }),
      link('e', { eventId: null, phone: '34567' }),
    ],
  };

  it('knows every event and reference, also archived ones and ones without events', () => {
    const { allEvents, knownRefs, directRefs } = catalogueInputs(catalogue);
    expect(allEvents).toEqual(catalogue.events);
    expect(knownRefs).toEqual(new Set(['1834', '1847', '1821']));
    expect(directRefs).toEqual(new Set(['1834', '1821']));
  });

  it('collects the sales points of event links and direct links by reference', () => {
    const { referencePoints } = catalogueInputs(catalogue);
    expect(referencePoints).toEqual(new Map([
      ['1834', new Set(['12345', '23456', '34567'])],
      ['1821', new Set(['12345'])],
    ]));
  });

  it('the download list has the sales points of the other events of a selected reference too', () => {
    const { referencePoints } = catalogueInputs(catalogue);
    const [e26] = buildEvents(catalogue, TODAY);
    expect(e26!.id).toBe('e26');
    expect(e26!.salesPoints).toEqual(['12345']);
    expect(otherSalesPoints([e26!], referencePoints, '12345')).toEqual(['23456', '34567']);
    expect(otherSalesPoints([e26!], referencePoints, '34567')).toEqual(['12345', '23456']);
  });
});

describe('reportInstruction', () => {
  it.each([
    [['Tapahtumat (12345)'], 'lataa myyntipaikan Tapahtumat (12345) raportti'],
    [['Tapahtumat (12345)', '23456'], 'lataa myyntipaikkojen Tapahtumat (12345) ja 23456 raportit'],
    [['Tapahtumat (12345)', 'Kioski (23456)', '34567'], 'lataa myyntipaikkojen Tapahtumat (12345), Kioski (23456) ja 34567 raportit'],
  ])('%j', (points, start) => {
    expect(reportInstruction(points)).toBe(`MobilePay: ${start} samalta ajalta ja valitse latauksessa Henkilökohtaiset tiedot.`);
  });
});
