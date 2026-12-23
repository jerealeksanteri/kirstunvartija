import { describe, expect, it } from 'vitest';
import { ledger, mpCsv } from '../bookkeeping/fixtures';
import { base, op, reg, taxEvent, X, Y } from './fixtures';
import { runTaxman, type TaxmanInput } from './index';
import { emptyState } from './store';

describe('runTaxman', () => {
  it('runs a whole event: assignments, suggestions, unpaid and no notices', () => {
    const run = runTaxman(base());
    expect(run.range).toEqual({ from: '2026-11-01', to: '2026-12-17' });
    expect(run.notices).toEqual([]);
    expect(run.files.every((f) => f.ok)).toBe(true);
    const [x, y] = run.match!.events;
    const byName = (n: string) => x!.registrants.find((r) => r.registrant.displayName === n)!;
    expect(byName('Matti Meikäläinen')).toMatchObject({ status: 'paid', paidCents: 1500 });
    expect(byName('Pekka Peloton')).toMatchObject({ status: 'paid', paidCents: 1500 });
    expect(byName('Maija Maksamaton').status).toBe('unpaid');
    expect(x!.totals).toMatchObject({ registrants: 3, receivedCents: 3000, paid: 2, unpaid: 1 });
    expect(y!.suggestions).toHaveLength(1);
    expect(y!.suggestions[0]!.candidates).toEqual(['nimi:liisa virtanen']);
    expect('registrationWarnings' in run).toBe(false);
  });

  it('warns that transfers were not checked without the OP statement', () => {
    const run = runTaxman(base({ paymentFiles: base().paymentFiles.filter((f) => f.name !== 'op.csv') }));
    expect(run.notices).toEqual([
      'Tilisiirtoja ei tarkistettu, koska OP:n tiliotetta ei ole lisätty. Tilisiirrolla maksaneet näkyvät maksamattomina.',
    ]);
    const x = run.match!.events[0]!;
    expect(x.registrants.find((r) => r.registrant.displayName === 'Pekka Peloton')!.status).toBe('unpaid');
  });

  it('warns about the missing MobilePay report', () => {
    const run = runTaxman(base({ paymentFiles: [{ name: 'op.csv', bytes: op }] }));
    expect(run.notices).toEqual(['MobilePay-maksuja ei tarkistettu, koska MobilePayn raporttia ei ole lisätty.']);
  });

  it('returns no match and a notice without any payment file', () => {
    const run = runTaxman(base({ paymentFiles: [] }));
    expect(run.match).toBeNull();
    expect(run.notices).toEqual(['Lisää MobilePayn raportti tai OP:n tiliote.']);
    expect(run.range).toEqual({ from: '2026-11-01', to: '2026-12-17' });
  });

  it('keeps the message of an unknown file', () => {
    const run = runTaxman(base({ paymentFiles: [{ name: 'x.csv', bytes: new TextEncoder().encode('a;b\n1;2\n') }] }));
    expect(run.files[0]!.ok).toBe(false);
    expect(run.files[0]!.error).toMatch(/^Tuntematon tiedosto\./);
    expect(run.match).toBeNull();
  });

  it('an event without registrations is not ready and its referenced payments are unregistered', () => {
    const run = runTaxman(base({ registrations: {} }));
    const x = run.match!.events[0]!;
    expect(x.ready).toBe(false);
    expect(x.notReadyReason).toBe('Lisää tapahtuman ilmoittautumiset.');
    expect(x.unregistered.length).toBeGreaterThan(0);
  });

  it('reports an unreadable table and an unmapped file as not ready', () => {
    const run = runTaxman(base({
      registrations: {
        '1834': { fileName: 'a.xlsx', table: { ok: false, error: 'Rikki.' }, mapping: { roles: {}, prices: {}, pricesConfirmed: false, suggested: {} } },
        '1847': reg([['Liisa Virtanen']], false),
      },
    }));
    const [x, y] = run.match!.events;
    expect(x!.notReadyReason).toBe('Rikki.');
    expect(y!.ready).toBe(false);
    expect(y!.notReadyReason).toBe('Valitse sarakkeille roolit, niin maksut tarkistetaan.');
  });

  it('notices payments of events that were not selected', () => {
    const run = runTaxman(base({ selected: [Y] }));
    expect(run.notices).toEqual(['1 maksua kuuluu tapahtumiin tai vakioviitteisiin, joita ei valittu.']);
  });

  it('notices payments of a vakioviite that has no events', () => {
    const run = runTaxman(base({ selected: [Y], allEvents: [Y] }));
    expect(run.notices).toEqual(['1 maksua kuuluu tapahtumiin tai vakioviitteisiin, joita ei valittu.']);
  });

  it('notices payments of a selected event of several years without usable registrations', () => {
    const X25 = taxEvent({ id: 'x25', start: '2025-11-01', due: '2025-11-30', status: 'checked' });
    const text = '2 maksua kuuluu valittuihin tapahtumiin, joiden ilmoittautumiset puuttuvat tai ovat kesken.';
    const missing = base({ selected: [X], allEvents: [X, X25, Y], registrations: {} });
    expect(runTaxman(missing).notices).toEqual([text]);
    // The file is there, but the columns have no roles yet.
    expect(runTaxman({ ...missing, registrations: { '1834': reg([['Matti Meikäläinen']], false) } }).notices).toEqual([text]);
    // One event on the reference: as before.
    expect(runTaxman({ ...missing, allEvents: [X, Y] }).notices).toEqual([]);
  });

  it('reads a payment made at the sales point of another link on the reference', () => {
    const elsewhere = mpCsv(ledger('34567', [{ date: '2026-11-20', sales: [{ cents: 1500, message: '1834' }] }])
      .map((r) => (r.type === 'Toteutunut' ? { ...r, name: 'Matti Meikäläinen' } : r)));
    const input = base({ selected: [X], paymentFiles: [{ name: 'mp.csv', bytes: elsewhere }] });
    const suggestions = (i: TaxmanInput) => runTaxman(i).match!.events[0]!.suggestions.map((s) => s.reason);
    expect(suggestions(input)).toEqual([]);
    expect(suggestions({ ...input, referencePoints: new Map([['1834', new Set(['12345', '34567'])]]) })).toEqual([
      'Maksu tuli myyntipaikkaan, jota ei ole tapahtuman Pikkujoulut linkeissä.',
    ]);
  });

  it('names the checked events whose payments are already used, with the dates that tell them apart', () => {
    const X25 = taxEvent({ id: 'x25', start: '2025-11-01', due: '2025-11-30', status: 'checked' });
    const Z = taxEvent({ reference: '987', name: 'Syysretki', status: 'checked' });
    const run = runTaxman(base({
      allEvents: [X, X25, Y, Z],
      used: [
        { paymentId: 'op:A1', eventId: 'x25' },
        { paymentId: 'op:A1', eventId: '987' },
        { paymentId: 'op:absent', eventId: '1847' },
      ],
    }));
    expect(run.notices).toEqual([
      '1 maksua on jo käytetty tarkistetuissa tapahtumissa: Syysretki, Pikkujoulut (1.11.2025–30.11.2025).',
    ]);
    const pekka = run.match!.events[0]!.registrants.find((r) => r.registrant.displayName === 'Pekka Peloton')!;
    expect(pekka.status).toBe('unpaid');
  });

  it('applies decisions from the state', () => {
    const state = {
      ...emptyState(),
      decisions: { '1834': [{ type: 'resolveRegistrant' as const, registrantId: 'nimi:maija maksamaton', note: 'Maksoi käteisellä' }] },
    };
    const x = runTaxman(base({ state })).match!.events[0]!;
    expect(x.registrants.find((r) => r.registrant.displayName === 'Maija Maksamaton')).toMatchObject({
      status: 'resolved', note: 'Maksoi käteisellä',
    });
  });
});

describe('runTaxman, event ids that differ from the references', () => {
  it('finds the registrations, their mapping and the decisions by event id', () => {
    const run = runTaxman(base({
      selected: [taxEvent({ id: 'e1' })],
      allEvents: [taxEvent({ id: 'e1' }), Y],
      registrations: { e1: reg([['Matti Meikäläinen'], ['Maija Maksamaton']]) },
      state: { ...emptyState(), decisions: { e1: [{ type: 'resolveRegistrant', registrantId: 'nimi:maija maksamaton', note: 'Käteinen' }] } },
    }));
    const x = run.match!.events[0]!;
    expect(x.ready).toBe(true);
    expect(x.registrants.map((r) => r.status)).toEqual(['paid', 'resolved']);
  });
});
