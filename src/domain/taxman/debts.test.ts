import { describe, expect, it } from 'vitest';
import type { Debt } from '../debts';
import { amountDiffers, debtHints, debtNote, leftOut, leftOutNote, linkDebts, missingCents, newDebts, noAmountNote, paidWithDebt, registrantOf, sharesEmail, transferQuestion, type EventDebts } from './debts';
import { both, registrant, taxEvent } from './fixtures';
import type { EventResult, RegistrantResult, RegistrantStatus } from './match';

const debt = (over: Partial<Debt> = {}): Debt => ({
  id: 'd1',
  eventId: 'e1',
  registrantId: 'matti@example.com',
  name: 'Matti Meikäläinen',
  email: 'matti@example.com',
  amountCents: 1500,
  note: '',
  created: '2027-01-01',
  contacts: [],
  ...over,
});

const person = (id: string, email = '', displayName = 'Matti Meikäläinen') => registrant({ id, email, displayName });

function result(id: string, status: RegistrantStatus = 'unpaid', paidCents = 0, expected: number | null = 1500): RegistrantResult {
  return {
    registrant: registrant({ id, displayName: `Testi ${id}`, email: `${id}@example.com`, expectedCents: expected }),
    payments: [],
    paidCents,
    status,
    message: null,
    note: null,
  };
}

const links = (linked: readonly string[] = [], ambiguous: readonly string[] = []): EventDebts => ({
  byRegistrant: new Map(linked.map((id) => [id, debt({ registrantId: id })])),
  ambiguous: new Set(ambiguous),
  taken: new Set(linked),
  missing: 0,
});

const eventResult = (registrants: readonly RegistrantResult[]): EventResult => ({
  ...both([]).events[0]!,
  event: taxEvent(),
  registrants,
});

describe('linkDebts', () => {
  const linked = (l: EventDebts) => [...l.byRegistrant].map(([id, d]) => [id, d.id]);

  it('links by id also when the e-mail differs', () => {
    const l = linkDebts([debt({ registrantId: 'id:7', email: 'old@example.com' })], 'e1', [person('id:7', 'new@example.com')]);
    expect(linked(l)).toEqual([['id:7', 'd1']]);
    expect(l.missing).toBe(0);
  });

  it('links by e-mail when the id has changed', () => {
    const l = linkDebts([debt({ registrantId: 'id:7' })], 'e1', [person('matti@example.com', 'matti@example.com')]);
    expect(linked(l)).toEqual([['matti@example.com', 'd1']]);
    expect(l.ambiguous.size).toBe(0);
    expect(l.missing).toBe(0);
  });

  it('compares e-mails without case and outer spaces', () => {
    const l = linkDebts([debt({ registrantId: 'id:7', email: ' Matti@Example.com ' })], 'e1', [person('matti@example.com', 'matti@example.com')]);
    expect(linked(l)).toEqual([['matti@example.com', 'd1']]);
  });

  it('leaves the second registrant of an e-mail alone when the first has the case', () => {
    const l = linkDebts([debt({ registrantId: 'a@example.com', email: 'a@example.com' })], 'e1', [
      person('a@example.com', 'a@example.com'),
      person('a@example.com #2', 'a@example.com'),
    ]);
    expect(linked(l)).toEqual([['a@example.com', 'd1']]);
    expect(l.ambiguous.size).toBe(0);
    expect(l.missing).toBe(0);
  });

  it('links ids over all registrants before any e-mail', () => {
    const l = linkDebts(
      [debt({ id: 'd2', registrantId: 'id:7', email: 'a@example.com' }), debt({ registrantId: 'a@example.com #2', email: 'a@example.com' })],
      'e1',
      [person('a@example.com', 'a@example.com'), person('a@example.com #2', 'a@example.com')],
    );
    expect(linked(l)).toEqual([['a@example.com #2', 'd1'], ['a@example.com', 'd2']]);
  });

  it('does not choose between two registrants with the e-mail', () => {
    const l = linkDebts([debt({ registrantId: 'id:7' })], 'e1', [
      person('matti@example.com', 'matti@example.com'),
      person('matti@example.com #2', 'matti@example.com'),
    ]);
    expect(l.byRegistrant.size).toBe(0);
    expect([...l.ambiguous]).toEqual(['matti@example.com', 'matti@example.com #2']);
    expect(l.missing).toBe(0);
  });

  it('does not choose between two cases of the same name, and counts the one that has nobody', () => {
    const l = linkDebts([debt({ registrantId: 'id:7' }), debt({ id: 'd2', registrantId: 'id:8' })], 'e1', [
      person('matti@example.com', 'matti@example.com'),
    ]);
    expect(l.byRegistrant.size).toBe(0);
    expect([...l.ambiguous]).toEqual(['matti@example.com']);
    expect(l.missing).toBe(1);
  });

  it('counts one of two cases as missing when no name agrees with the only registrant', () => {
    const l = linkDebts([debt({ registrantId: 'id:7' }), debt({ id: 'd2', registrantId: 'id:8', name: 'Testi Toinen' })], 'e1', [
      person('matti@example.com', 'matti@example.com', 'Testi Asiakas'),
    ]);
    expect(l.byRegistrant.size).toBe(0);
    expect([...l.ambiguous]).toEqual(['matti@example.com']);
    expect(l.missing).toBe(1);
  });

  it('counts the cases that fit nobody', () => {
    const l = linkDebts(
      [debt({ registrantId: 'id:7', email: 'gone@example.com' }), debt({ id: 'd2', registrantId: 'id:8', email: '' })],
      'e1',
      [person('nimi:testi asiakas')],
    );
    expect(l.byRegistrant.size).toBe(0);
    expect(l.ambiguous.size).toBe(0);
    expect(l.missing).toBe(2);
  });

  const shared = 'x@example.com';
  const caseOfA = debt({ registrantId: shared, email: shared, name: 'Testi Ensimmäinen' });
  const personB = (id: string) => person(id, shared, 'Testi Toinen');

  it('does not give the case to the person who has inherited the id', () => {
    const l = linkDebts([caseOfA], 'e1', [personB(shared)]);
    expect(l.byRegistrant.size).toBe(0);
    expect([...l.ambiguous]).toEqual([shared]);
    expect([...l.taken]).toEqual([shared]);
    const b = { ...result('b'), registrant: personB(shared) };
    expect(newDebts([b], l, 'one').add).toEqual([]);
    expect(leftOut(eventResult([b]), l)).toBe(1);
  });

  it('does not give the case to the last registrant of the e-mail by elimination', () => {
    const l = linkDebts([caseOfA], 'e1', [personB(`${shared} #2`)]);
    expect(l.byRegistrant.size).toBe(0);
    expect([...l.ambiguous]).toEqual([`${shared} #2`]);
    const b = { ...result('b'), registrant: personB(`${shared} #2`) };
    expect(newDebts([b], l, 'one').add.map((d) => d.registrantId)).toEqual([`${shared} #2`]);
  });

  it('links by name among those who share the e-mail', () => {
    const l = linkDebts([debt({ registrantId: 'id:7', email: shared, name: 'Testi Toinen' })], 'e1', [
      person(shared, shared, 'Testi Ensimmäinen'),
      personB(`${shared} #2`),
    ]);
    expect(linked(l)).toEqual([[`${shared} #2`, 'd1']]);
    expect(l.ambiguous.size).toBe(0);
    expect(l.missing).toBe(0);
  });

  it('tells about a registrant whose id the case of another person uses', () => {
    const l = linkDebts([debt({ registrantId: shared, email: shared, name: 'Testi Toinen' })], 'e1', [
      person(shared, shared, 'Testi Ensimmäinen'),
      personB(`${shared} #2`),
    ]);
    expect(linked(l)).toEqual([[`${shared} #2`, 'd1']]);
    expect([...l.ambiguous]).toEqual([shared]);
    expect(l.missing).toBe(0);
    const a = { ...result('a'), registrant: person(shared, shared, 'Testi Ensimmäinen') };
    expect(newDebts([a], l, 'one').add).toEqual([]);
  });

  it('ignores word order and case in names', () => {
    const l = linkDebts([debt()], 'e1', [person('matti@example.com', 'matti@example.com', 'MEIKÄLÄINEN matti')]);
    expect(linked(l)).toEqual([['matti@example.com', 'd1']]);
  });

  it('trusts the id of a registrant without an e-mail', () => {
    const l = linkDebts([debt({ registrantId: 'id:7', email: '' })], 'e1', [person('id:7', '', 'Matti Meikalainen-Korjattu')]);
    expect(linked(l)).toEqual([['id:7', 'd1']]);
  });

  it('ignores the cases of other events', () => {
    const l = linkDebts([debt({ eventId: 'e2' })], 'e1', [person('matti@example.com', 'matti@example.com')]);
    expect(l.byRegistrant.size).toBe(0);
    expect(l.missing).toBe(0);
  });
});

describe('registrantOf', () => {
  const shared = 's@example.com';
  const anna = debt({ registrantId: shared, email: shared, name: 'Anna Esimerkki' });
  const results = (...people: ReturnType<typeof person>[]) =>
    [{ ...eventResult(people.map((p) => ({ ...result('x'), registrant: p }))), event: taxEvent({ id: 'e1' }), ready: true }];
  const bertta = (id: string) => person(id, shared, 'Bertta Esimerkki');

  it('is the registrant the case is linked to', () => {
    expect(registrantOf(anna, [anna], results(person(shared, shared, 'Anna Esimerkki')))).toBe(shared);
  });

  it('is nobody when another person has inherited the id', () => {
    expect(registrantOf(anna, [anna], results(bertta(shared)))).toBeNull();
  });

  it('is the new id after the rows have changed places', () => {
    expect(registrantOf(anna, [anna], results(bertta(shared), person(`${shared} #2`, shared, 'Anna Esimerkki')))).toBe(`${shared} #2`);
  });

  it('is nobody when it is not clear whose the case is', () => {
    const old = { ...anna, registrantId: 'id:7' };
    const two = results(person(shared, shared, 'Anna Esimerkki'), person(`${shared} #2`, shared, 'Anna Esimerkki'));
    expect(registrantOf(old, [old], two)).toBeNull();
  });

  it('tells the cases of one e-mail apart', () => {
    const other = { ...anna, id: 'd2', registrantId: `${shared} #2`, name: 'Bertta Esimerkki' };
    const swapped = results(bertta(shared), person(`${shared} #2`, shared, 'Anna Esimerkki'));
    expect(registrantOf(anna, [anna, other], swapped)).toBe(`${shared} #2`);
    expect(registrantOf(other, [anna, other], swapped)).toBe(shared);
  });

  it('is not known without ready results for the event', () => {
    const [ready] = results(person(shared, shared, 'Anna Esimerkki'));
    expect(registrantOf(anna, [anna], [])).toBeUndefined();
    expect(registrantOf(anna, [anna], [{ ...ready!, ready: false, registrants: [] }])).toBeUndefined();
    expect(registrantOf({ ...anna, eventId: 'e2' }, [anna], [ready!])).toBeUndefined();
  });
});

describe('sharesEmail', () => {
  const a = person('a@example.com', 'a@example.com');
  const a2 = person('a@example.com #2', 'a@example.com');

  it('is true when another registrant has the same e-mail', () => {
    expect(sharesEmail(a, [a, a2])).toBe(true);
    expect(sharesEmail(a2, [a, a2])).toBe(true);
  });

  it('is false for the only one with the e-mail, and without an e-mail', () => {
    expect(sharesEmail(a, [a, person('b@example.com', 'b@example.com')])).toBe(false);
    expect(sharesEmail(person('id:1'), [person('id:1'), person('id:2')])).toBe(false);
  });
});

describe('missingCents', () => {
  it('is the expected amount less the paid, null when the expected is not known', () => {
    expect(missingCents(result('a', 'short', 500))).toBe(1000);
    expect(missingCents(result('a', 'over', 2000))).toBe(0);
    expect(missingCents(result('a', 'unpaid', 0, null))).toBeNull();
  });
});

describe('newDebts', () => {
  it('takes the unpaid and short who have no case, and counts the unknown amounts', () => {
    const results = [
      result('a'),
      result('b', 'short', 500),
      result('c', 'paid', 1500),
      result('d'),
      result('e', 'unpaid', 0, null),
      result('f', 'resolved'),
    ];
    expect(newDebts(results, links(['d']), 'all')).toEqual({
      add: [
        { registrantId: 'a', name: 'Testi a', email: 'a@example.com', amountCents: 1500 },
        { registrantId: 'b', name: 'Testi b', email: 'b@example.com', amountCents: 1000 },
      ],
      noAmount: 1,
    });
  });

  it('takes an ambiguous registrant only one at a time', () => {
    const l = links([], ['a']);
    expect(newDebts([result('a')], l, 'all')).toEqual({ add: [], noAmount: 0 });
    expect(newDebts([result('a')], l, 'one').add.map((d) => d.registrantId)).toEqual(['a']);
  });

  it('skips a registrant who already has a case, also one at a time', () => {
    // Linked by e-mail and name: the case has another id, so only the link tells about it.
    const l = { ...links(['a']), taken: new Set(['id:7']) };
    expect(newDebts([result('a')], l, 'one')).toEqual({ add: [], noAmount: 0 });
  });

  it('never adds a registrant whose id a case already uses', () => {
    const l = { ...links([], ['a']), taken: new Set(['a', 'b']) };
    for (const mode of ['one', 'all'] as const) {
      expect(newDebts([result('a'), result('b', 'unpaid', 0, null)], l, mode)).toEqual({ add: [], noAmount: 0 });
    }
  });
});

describe('debtNote', () => {
  it('gives the amount and the latest contact', () => {
    const d = debt({ contacts: [{ date: '2027-01-03', type: 'reminder' }, { date: '2027-01-12', type: 'collection' }] });
    expect(debtNote(result('a'), d)).toBe('Perinnässä · 15,00 € · viimeksi 12.1.2027');
    expect(debtNote(result('a'), debt())).toBe('Perinnässä · 15,00 € · ei yhteyttä');
    expect(debtNote(result('a', 'unpaid', 0, null), debt())).toBe('Perinnässä · 15,00 € · ei yhteyttä');
  });

  it('gives both amounts when what is missing has changed', () => {
    expect(debtNote(result('a', 'short', 500), debt())).toBe('Perinnässä 15,00 € · puuttuu nyt 10,00 €');
  });

  it('says that the case is still open in any other list', () => {
    for (const status of ['paid', 'double', 'multiple', 'over', 'unchecked', 'resolved'] as const) {
      expect(debtNote(result('a', status, 500), debt())).toBe('Perintätapaus on yhä auki.');
    }
  });
});

describe('amountDiffers', () => {
  it('is true only for a known, different amount of an unpaid or short registrant', () => {
    expect(amountDiffers(result('a', 'short', 500), debt())).toBe(true);
    expect(amountDiffers(result('a'), debt({ amountCents: 1000 }))).toBe(true);
    expect(amountDiffers(result('a'), debt())).toBe(false);
    expect(amountDiffers(result('a', 'unpaid', 0, null), debt())).toBe(false);
    expect(amountDiffers(result('a', 'paid', 500), debt())).toBe(false);
  });
});

describe('counts of an event', () => {
  it('paidWithDebt counts those who have paid and still have a case', () => {
    const r = eventResult([
      result('a', 'paid'),
      result('b', 'double'),
      result('c', 'multiple'),
      result('d', 'over'),
      result('e', 'resolved'),
      result('f', 'unpaid'),
      result('g', 'paid'),
    ]);
    expect(paidWithDebt(r, links(['a', 'b', 'c', 'd', 'e', 'f']))).toBe(4);
  });

  it('leftOut counts the unpaid and short without a case, the ambiguous too', () => {
    const r = eventResult([result('a'), result('b', 'short'), result('c'), result('d'), result('e', 'paid')]);
    expect(leftOut(r, links(['c'], ['d']))).toBe(3);
  });
});

describe('debtHints', () => {
  const r = (paid: readonly string[]) => eventResult([...paid.map((id) => result(id, 'paid', 1500)), result('x')]);

  it('says nothing when nobody has paid and every case has its registrant', () => {
    expect(debtHints(r([]), links(['x']))).toEqual([]);
  });

  it('tells how many have paid and still have a case', () => {
    expect(debtHints(r(['a']), links(['a']))).toEqual(['1 maksaneella on yhä avoin perintätapaus.']);
    expect(debtHints(r(['a', 'b']), links(['a', 'b']))).toEqual(['2 maksaneella on yhä avoin perintätapaus.']);
  });

  it('tells how many have paid and may still have a case', () => {
    const unclear = 'maksaneella voi olla avoin perintätapaus. Tarkista Perinnästä.';
    expect(debtHints(r(['a']), links([], ['x']))).toEqual([]);
    expect(debtHints(r(['a']), links([], ['a', 'x']))).toEqual([`1 ${unclear}`]);
    expect(debtHints(r(['a', 'b']), links([], ['a', 'b']))).toEqual([`2 ${unclear}`]);
  });

  it('counts every status that has paid as possibly paid with a case', () => {
    const all = (['paid', 'double', 'multiple', 'over', 'short', 'unchecked', 'resolved', 'unpaid'] as const).map((s) => result(s, s));
    expect(debtHints(eventResult(all), links([], all.map((x) => x.registrant.id)))).toEqual([
      '4 maksaneella voi olla avoin perintätapaus. Tarkista Perinnästä.',
    ]);
  });

  it('tells how many cases fit nobody in the file, after those who have paid', () => {
    expect(debtHints(r([]), { ...links(), missing: 1 })).toEqual([
      '1 perintätapaus ei löydy ilmoittautumisista. Tarkista se Perinnästä.',
    ]);
    expect(debtHints(r(['a']), { ...links(['a']), missing: 2 })).toEqual([
      '1 maksaneella on yhä avoin perintätapaus.',
      '2 perintätapausta ei löydy ilmoittautumisista. Tarkista ne Perinnästä.',
    ]);
  });
});

describe('noAmountNote', () => {
  it('follows the toast, or is empty', () => {
    expect(noAmountNote(0)).toBe('');
    expect(noAmountNote(1)).toBe(' 1 ilmoittautuneen summa puuttuu, joten häntä ei siirretty.');
    expect(noAmountNote(3)).toBe(' 3 ilmoittautuneen summa puuttuu, joten heitä ei siirretty.');
  });
});

describe('leftOutNote', () => {
  it('continues the question, or is empty', () => {
    expect(leftOutNote(0)).toBe('');
    expect(leftOutNote(1)).toBe(' 1 maksamaton tai vajaasti maksanut ei ole perinnässä. Hänen tietonsa eivät säily.');
    expect(leftOutNote(3)).toBe(' 3 maksamatonta tai vajaasti maksanutta ei ole perinnässä. Heidän tietonsa eivät säily.');
  });
});

describe('transferQuestion', () => {
  it('asks nothing when both files are there and no suggestions are open', () => {
    expect(transferQuestion({ hasStatement: true, hasReport: true, suggestions: 0 })).toBeNull();
  });

  it('tells each reason in order', () => {
    expect(transferQuestion({ hasStatement: false, hasReport: false, suggestions: 2 })).toBe(
      'OP:n tiliotetta ei ole lisätty, joten tilisiirrolla maksaneet ovat listalla. ' +
      'MobilePayn raporttia ei ole lisätty, joten MobilePaylla maksaneet ovat listalla. ' +
      'Tapahtumassa on 2 kuitattavaa ehdotusta, joten joku listalla voi olla jo maksanut. ' +
      'Siirretäänkö silti perintään?',
    );
    expect(transferQuestion({ hasStatement: true, hasReport: true, suggestions: 1 })).toBe(
      'Tapahtumassa on 1 kuitattava ehdotus, joten joku listalla voi olla jo maksanut. Siirretäänkö silti perintään?',
    );
  });
});
