import { describe, expect, it } from 'vitest';
import type { EventItem } from './catalogue';
import { emptyData, type AppData } from './data';
import {
  addContact,
  addDebts,
  canResolve,
  checkContactDate,
  closeDebt,
  debtGroups,
  defaultMessage,
  editDebt,
  lastContact,
  removeContact,
  setDebtAmount,
  type ContactType,
  type Debt,
  type DebtRow,
  type NewDebt,
} from './debts';
import { parseAmount } from './amount';
import { addDecision, emptyState, type Decision } from './taxman/store';

const TODAY = '2027-01-12';
const NOTHING = 'Anna summa, joka on yli 0 €. Jos kaikki on maksettu, valitse Merkitse maksetuksi.';

const event = (id: string, over: Partial<EventItem> = {}): EventItem => ({
  id,
  reference: id,
  name: `Tapahtuma ${id}`,
  start: '2026-11-01',
  due: '2026-12-01',
  status: 'unchecked',
  ...over,
});

const contact = (date: string, type: ContactType = 'reminder') => ({ date, type });

const debt = (id: string, over: Partial<Debt> = {}): Debt => ({
  id,
  eventId: 'e1',
  registrantId: `${id}@example.com`,
  name: 'Testi Asiakas',
  email: `${id}@example.com`,
  amountCents: 1500,
  note: '',
  created: '2027-01-02',
  contacts: [],
  ...over,
});

const data = (debts: readonly Debt[] = [], events: readonly EventItem[] = [event('e1'), event('e2')]): AppData => ({
  ...emptyData(),
  events,
  debts,
});

const person = (registrantId: string): NewDebt => ({
  registrantId,
  name: 'Matti Meikäläinen',
  email: registrantId,
  amountCents: 2000,
});

const ids = () => {
  let n = 0;
  return () => `d${++n}`;
};

const decided = (d: AppData, x: Decision): AppData => ({ ...d, taxman: addDecision(d.taxman, 'e1', x) });

describe('addDebts', () => {
  it('adds cases with an id, the day and no contacts or note', () => {
    const next = addDebts(data(), 'e1', [person('a@example.com'), person('b@example.com')], '2027-01-02', ids());
    expect(next.debts).toEqual([
      { ...person('a@example.com'), id: 'd1', eventId: 'e1', note: '', created: '2027-01-02', contacts: [] },
      { ...person('b@example.com'), id: 'd2', eventId: 'e1', note: '', created: '2027-01-02', contacts: [] },
    ]);
  });

  it('skips a registrant who already has a case in the event', () => {
    const once = addDebts(data(), 'e1', [person('a@example.com'), person('a@example.com')], TODAY, ids());
    expect(once.debts).toHaveLength(1);
    expect(addDebts(once, 'e1', [person('a@example.com')], TODAY, ids()).debts).toEqual(once.debts);
    expect(addDebts(once, 'e2', [person('a@example.com')], TODAY, () => 'x').debts).toHaveLength(2);
  });
});

describe('contacts', () => {
  it('a contact date must be a real day that is not in the future', () => {
    expect(checkContactDate('', TODAY)).toBe('Anna päivä.');
    expect(checkContactDate('2027-02-30', TODAY)).toBe('Anna päivä.');
    expect(checkContactDate('2027-01-13', TODAY)).toBe('Päivä ei voi olla tulevaisuudessa.');
    expect(checkContactDate(TODAY, TODAY)).toBeNull();
  });

  it('a contact goes to every chosen case, in date order', () => {
    const d = data([debt('a', { contacts: [contact('2027-01-12')] }), debt('b'), debt('c')]);
    const next = addContact(d, ['a', 'b'], contact('2027-01-03'));
    expect(next.debts[0]!.contacts).toEqual([contact('2027-01-03'), contact('2027-01-12')]);
    expect(next.debts[1]!.contacts).toEqual([contact('2027-01-03')]);
    expect(next.debts[2]).toBe(d.debts[2]);
    const same = addContact(next, ['b'], contact('2027-01-03', 'other'));
    expect(same.debts[1]!.contacts).toEqual([contact('2027-01-03'), contact('2027-01-03', 'other')]);
  });

  it('removes one contact by its index', () => {
    const d = data([debt('a', { contacts: [contact('2027-01-03'), contact('2027-01-12', 'other')] })]);
    expect(removeContact(d, 'a', 0).debts[0]!.contacts).toEqual([contact('2027-01-12', 'other')]);
  });
});

describe('editing', () => {
  const d = data([debt('a'), debt('b')]);

  it('edits the amount and the note', () => {
    const first = editDebt(d, 'a', { amount: '12,50', note: '  lupasi maksaa \n' });
    expect(first.ok && first.data.debts).toEqual([debt('a', { amountCents: 1250, note: 'lupasi maksaa' }), debt('b')]);
    const second = editDebt(d, 'a', { amount: '1 250,50 €', note: '' });
    expect(second.ok && second.data.debts[0]!.amountCents).toBe(125050);
    expect(setDebtAmount(d, 'b', 1000).debts).toEqual([debt('a'), debt('b', { amountCents: 1000 })]);
  });

  it('refuses an amount of nothing', () => {
    for (const amount of ['', '0', '0,00 €']) {
      expect(editDebt(d, 'a', { amount, note: '' })).toEqual({ ok: false, errors: { amount: NOTHING } });
    }
    const parsed = parseAmount('abc');
    expect(editDebt(d, 'a', { amount: 'abc', note: '' })).toEqual({
      ok: false,
      errors: { amount: parsed.ok ? '' : parsed.error },
    });
  });
});

describe('closing', () => {
  const d = data([debt('a', { note: 'oma huomautus', contacts: [contact('2027-01-03')] }), debt('b')]);

  it('removes the case and changes nothing else', () => {
    for (const reason of ['paid', 'waived'] as const) {
      expect(closeDebt(d, 'a', reason, false)).toEqual({ ...d, debts: [debt('b')] });
    }
  });

  it('can mark the registrant resolved', () => {
    const notes = { paid: 'Maksettu (Perintä)', waived: 'Luovuttu saatavasta' } as const;
    for (const reason of ['paid', 'waived'] as const) {
      const next = closeDebt(d, 'a', reason, true);
      expect(next.debts).toEqual([debt('b')]);
      expect(next.taxman.decisions).toEqual({
        e1: [{ type: 'resolveRegistrant', registrantId: 'a@example.com', note: notes[reason] }],
      });
    }
  });

  it('can be resolved only in an unchecked event without an earlier mark', () => {
    expect(canResolve(d, d.debts[0]!)).toBe(true);
    const checked = data(d.debts, [event('e1', { status: 'checked' })]);
    expect(canResolve(checked, checked.debts[0]!)).toBe(false);
    expect(closeDebt(checked, 'a', 'paid', true).taxman).toEqual(emptyState());
    const marked = decided(d, { type: 'resolveRegistrant', registrantId: 'a@example.com', note: 'käteinen' });
    expect(canResolve(marked, marked.debts[0]!)).toBe(false);
    expect(closeDebt(marked, 'a', 'waived', true).taxman).toEqual(marked.taxman);
  });

  it('marks the registrant who is given instead of the one of the transfer', () => {
    const next = closeDebt(d, 'a', 'paid', true, 'a@example.com #2');
    expect(next.debts).toEqual([debt('b')]);
    expect(next.taxman.decisions).toEqual({
      e1: [{ type: 'resolveRegistrant', registrantId: 'a@example.com #2', note: 'Maksettu (Perintä)' }],
    });
  });

  it('looks for the earlier mark of the registrant who is given', () => {
    const marked = decided(d, { type: 'resolveRegistrant', registrantId: 'a@example.com #2', note: 'käteinen' });
    expect(canResolve(marked, marked.debts[0]!, 'a@example.com #2')).toBe(false);
    expect(closeDebt(marked, 'a', 'waived', true, 'a@example.com #2').taxman).toEqual(marked.taxman);
    expect(canResolve(marked, marked.debts[0]!)).toBe(true);
  });

  it('keeps the earlier decisions of the event', () => {
    const assign: Decision = { type: 'assign', paymentId: 'p1', registrantId: 'a@example.com' };
    const next = closeDebt(decided(d, assign), 'a', 'paid', true);
    expect(next.taxman.decisions.e1).toContainEqual(assign);
    expect(next.taxman.decisions.e1).toHaveLength(2);
  });
});

describe('the message', () => {
  it('is a reminder until one has been recorded', () => {
    const last = (types: ContactType[]) => defaultMessage(debt('a', { contacts: types.map((t) => contact(TODAY, t)) }));
    expect(last([])).toBe('reminder');
    expect(last(['other'])).toBe('reminder');
    expect(last(['reminder', 'other'])).toBe('collection');
    expect(last(['collection'])).toBe('collection');
  });

  it('knows the latest contact', () => {
    expect(lastContact(debt('a'))).toBeNull();
    const two = debt('a', { contacts: [contact('2027-01-03'), contact('2027-01-12', 'other')] });
    expect(lastContact(two)).toEqual(contact('2027-01-12', 'other'));
  });
});

describe('debtGroups', () => {
  const order = (rows: readonly DebtRow[]) => rows.map((r) => r.debt.id);
  const silent = (id: string, date: string, over: Partial<Debt> = {}) => debt(id, { contacts: [contact(date)], ...over });

  it('puts the longest silent first, then by name and id', () => {
    const d = data([
      silent('d', '2027-01-05', { name: 'Öhman' }),
      silent('c', '2027-01-05', { name: 'Åberg' }),
      silent('b', '2027-01-05', { name: 'Åberg' }),
      debt('a', { contacts: [contact('2027-01-01'), contact('2027-01-10')] }),
      silent('e', '2027-01-02'),
    ]);
    expect(order(debtGroups(d, TODAY).waiting)).toEqual(['e', 'b', 'c', 'd', 'a']);
  });

  it('orders those not contacted by due date and name, no due date last', () => {
    const events = [event('e1', { due: '' }), event('e2', { due: '2026-12-05' }), event('e3', { due: '2026-11-05' })];
    const d = data(
      [
        debt('a', { eventId: 'e1', name: 'Aino' }),
        debt('b', { eventId: 'e2', name: 'Bertta' }),
        debt('c', { eventId: 'e2', name: 'Aino' }),
        debt('d', { eventId: 'e3', name: 'Cecilia' }),
      ],
      events,
    );
    const { waiting, none } = debtGroups(d, TODAY);
    expect(waiting).toEqual([]);
    expect(order(none)).toEqual(['d', 'c', 'b', 'a']);
    expect(none[0]!.event.title).toBe('Tapahtuma e3');
  });

  it('puts the cases of one e-mail side by side, in the place of the first', () => {
    const same = { email: 'a@example.com' };
    const d = data([
      silent('a1', '2027-01-01', same),
      silent('b', '2027-01-02'),
      silent('a2', '2027-01-03', { ...same, eventId: 'e2' }),
      silent('n1', '2027-01-04', { email: '' }),
      silent('c', '2027-01-05'),
      silent('n2', '2027-01-06', { email: '' }),
    ]);
    const { waiting } = debtGroups(d, TODAY);
    expect(order(waiting)).toEqual(['a1', 'a2', 'b', 'n1', 'c', 'n2']);
    expect(waiting.flatMap((r) => r.others)).toEqual([]);
  });

  it('tells a person in both groups on both rows', () => {
    const same = { email: 'a@example.com' };
    const d = data([
      silent('w', '2027-01-01', same),
      debt('n', { ...same, eventId: 'e2' }),
      silent('x', '2027-01-02', { email: '' }),
      debt('y', { email: '' }),
    ]);
    const { waiting, none } = debtGroups(d, TODAY);
    expect(waiting.map((r) => r.others)).toEqual([['Tapahtuma e2'], []]);
    expect(none.map((r) => [r.debt.id, r.others])).toEqual([
      ['n', ['Tapahtuma e1']],
      ['y', []],
    ]);
  });
});
