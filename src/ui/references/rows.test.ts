import { afterEach, describe, expect, it } from 'vitest';
import type { EventItem, LinkItem, StandardRef } from '../../domain/catalogue';
import { setLanguage } from '../../texts';
import { deletionQuestion, eventDetails, neighbour, refNote, refRows, rowKeys } from './rows';

afterEach(() => setLanguage('fi'));

const ref = (reference: string, archived = false): StandardRef => ({ reference, name: `Viite ${reference}`, archived });
const event = (id: string, reference: string, start: string, over: Partial<EventItem> = {}): EventItem =>
  ({ id, reference, name: id, start, due: '', status: 'unchecked', ...over });
const link = (id: string, over: Partial<LinkItem>): LinkItem => ({
  id, eventId: null, reference: null, label: '', due: '', url: `https://example.com/${id}`, phone: '12345',
  amountCents: 1500, lock: true, savedAt: 1, ...over,
});

const catalogue = {
  refs: [ref('1847'), ref('1850', true), ref('1834'), ref('987')],
  events: [
    event('old', '1834', '2026-11-01'), event('moved', '1834', ''), event('new', '1834', '2027-11-01'), event('gone', '1850', '2025-01-01'),
  ],
  links: [
    link('a', { eventId: 'new' }), link('b', { eventId: 'new' }), link('c', { reference: '1847' }), link('d', { reference: '1834' }), link('e', {}),
  ],
};

describe('refRows', () => {
  const { listed, archived } = refRows(catalogue);

  it('lists the references in number order, the archived ones apart', () => {
    expect(listed.map((r) => r.ref.reference)).toEqual(['987', '1834', '1847']);
    expect(archived.map((r) => r.ref.reference)).toEqual(['1850']);
  });

  it('lists the newest event first and one without a start last, with their links', () => {
    expect(listed[1]!.events.map((e) => [e.event.id, e.links])).toEqual([['new', 2], ['old', 0], ['moved', 0]]);
  });

  it('counts the links directly under a reference', () => {
    expect(listed.map((r) => r.directLinks)).toEqual([0, 1, 1]);
  });
});

describe('texts of a row', () => {
  const row = (events: number, directLinks: number) =>
    ({ ref: ref('1834'), events: Array.from({ length: events }, (_, i) => ({ event: event(`e${i}`, '1834', ''), links: 0 })), directLinks });

  it('tells when a reference has no events', () => {
    expect(refNote(row(0, 0))).toBe('Ei tapahtumia · 0 linkkiä');
    expect(refNote(row(0, 1))).toBe('Ei tapahtumia · 1 linkki');
    expect(refNote(row(0, 2))).toBe('Ei tapahtumia · 2 linkkiä');
  });

  it('tells about direct links beside events, because they make payments uncertain', () => {
    expect(refNote(row(1, 0))).toBe('');
    expect(refNote(row(1, 1))).toBe('Lisäksi 1 linkki ilman tapahtumaa.');
    expect(refNote(row(2, 3))).toBe('Lisäksi 3 linkkiä ilman tapahtumaa.');
  });

  it('shows only the dates an event has', () => {
    const details = (start: string, due: string) => eventDetails({ event: event('e', '1834', start, { due }), links: 1 });
    expect(details('2027-11-01', '2027-11-30')).toBe('1.11.2027–30.11.2027 · 1 linkki');
    expect(details('', '2027-11-30')).toBe('eräpäivä 30.11.2027 · 1 linkki');
    expect(details('', '')).toBe('1 linkki');
  });
});

describe('deletionQuestion', () => {
  const none = { links: 0, decisions: 0, used: 0, debts: 0, mapping: false };

  it('tells everything that goes with the event', () => {
    expect(deletionQuestion('Sitsit', { links: 2, decisions: 3, used: 4, debts: 0, mapping: true })).toBe(
      'Poistetaanko Sitsit? Samalla poistetaan 2 linkkiä, 3 päätöstä ja 4 käytetyn maksun tunnistetta sekä ilmoittautumisten mäppäys. Tätä ei voi perua.',
    );
  });

  it.each([
    [{ links: 1, decisions: 1, used: 1 }, 'Samalla poistetaan 1 linkki, 1 päätös ja 1 käytetyn maksun tunniste.'],
    [{ links: 1 }, 'Samalla poistetaan 1 linkki.'],
    [{ links: 1, used: 2 }, 'Samalla poistetaan 1 linkki ja 2 käytetyn maksun tunnistetta.'],
    [{ links: 2, mapping: true }, 'Samalla poistetaan 2 linkkiä sekä ilmoittautumisten mäppäys.'],
    [{ mapping: true }, 'Samalla poistetaan ilmoittautumisten mäppäys.'],
  ])('leaves out what there is none of: %j', (counts, middle) => {
    expect(deletionQuestion('Sitsit', { ...none, ...counts })).toBe(`Poistetaanko Sitsit? ${middle} Tätä ei voi perua.`);
  });

  it.each([
    [1, '1 perintätapaus'],
    [2, '2 perintätapausta'],
  ])('counts %i collection cases', (debts, part) => {
    expect(deletionQuestion('Sitsit', { ...none, links: 1, debts })).toBe(
      `Poistetaanko Sitsit? Samalla poistetaan 1 linkki ja ${part}. Tätä ei voi perua.`,
    );
  });

  it.each([
    [{ links: 1, debts: 2 }, '1 link and 2 collection cases'],
    [{ links: 2, debts: 1 }, '2 links and 1 collection case'],
    [{ links: 2, decisions: 1, used: 1 }, '2 links, 1 decision and 1 ID of a used payment'],
    [{ links: 1, mapping: true }, '1 link as well as the column mapping of the registrations'],
    [{ mapping: true }, 'the column mapping of the registrations'],
  ])('lists in English what goes with the event: %j', (counts, things) => {
    setLanguage('en');
    expect(deletionQuestion('Sitsit', { ...none, ...counts })).toBe(`Delete Sitsit? This also deletes ${things}. This cannot be undone.`);
  });

  it('is short when nothing goes with the event', () => {
    expect(deletionQuestion('Sitsit', none)).toBe('Poistetaanko Sitsit? Tätä ei voi perua.');
  });
});

describe('neighbour', () => {
  const { listed } = refRows(catalogue);
  const all = rowKeys(listed);
  const without = (key: string) => all.filter((k) => k !== key);

  it('names every row in the order of the page', () => {
    expect(all).toEqual(['ref:987', 'ref:1834', 'event:new', 'event:old', 'event:moved', 'ref:1847']);
  });

  it.each([
    ['event:new', 'event:old'],
    ['event:old', 'event:moved'],
    ['event:moved', 'event:old'],
    ['ref:987', 'ref:1834'],
    ['ref:1847', 'ref:1834'],
  ])('after %s comes %s', (gone, next) => expect(neighbour(listed, without(gone), gone)).toBe(next));

  it('after the only event comes its reference, and after the only reference nothing', () => {
    const only = refRows({ refs: [ref('1834'), ref('1847')], events: [event('e', '1834', '')], links: [] }).listed;
    expect(neighbour(only, ['ref:1834', 'ref:1847'], 'event:e')).toBe('ref:1834');
    expect(neighbour(only, [], 'ref:1834')).toBeNull();
  });
});
