import { describe, expect, it } from 'vitest';
import {
  addDecision, clearDecisions, decisionCount, emptyState, parseState, pruneState, removeDecision, setMapping,
  type Decision,
} from './store';

const assign = (p: string, r: string): Decision => ({ type: 'assign', paymentId: p, registrantId: r });
const reject = (p: string, r: string): Decision => ({ type: 'reject', paymentId: p, registrantId: r });
const MAP = { roles: { Sähköposti: 'email' as const }, prices: { Lippu: { A: 1000, B: null } } };

describe('store', () => {
  it('add, replace and remove decisions', () => {
    let s = addDecision(emptyState(), 'A', assign('p1', 'r1'));
    s = addDecision(s, 'B', assign('p1', 'r2'));
    expect(s.decisions).toEqual({ B: [assign('p1', 'r2')] });
    s = addDecision(s, 'B', reject('p1', 'r3'));
    s = addDecision(s, 'B', reject('p1', 'r2'));
    expect(s.decisions.B).toEqual([reject('p1', 'r3'), reject('p1', 'r2')]);
    s = addDecision(s, 'B', assign('p1', 'r2'));
    expect(s.decisions.B).toEqual([reject('p1', 'r3'), assign('p1', 'r2')]);
    s = addDecision(s, 'A', { type: 'resolvePayment', paymentId: 'p1', note: 'x' });
    expect(s.decisions.B).toEqual([reject('p1', 'r3')]);
    s = addDecision(s, 'A', { type: 'resolveRegistrant', registrantId: 'r', note: '1' });
    s = addDecision(s, 'A', { type: 'resolveRegistrant', registrantId: 'r', note: '2' });
    expect(s.decisions.A).toHaveLength(2);
    const before = s;
    s = removeDecision(s, 'B', reject('p1', 'r3'));
    expect(s.decisions.B).toBeUndefined();
    expect(before.decisions.B).toHaveLength(1);
    expect(decisionCount(s, 'A')).toBe(2);
  });

  it('clearDecisions removes only that reference and keeps its mapping', () => {
    let s = setMapping(addDecision(emptyState(), 'A', assign('p', 'r')), 'A', MAP);
    s = addDecision(s, 'B', assign('q', 's'));
    s = clearDecisions(s, 'A');
    expect(s.decisions).toEqual({ B: [assign('q', 's')] });
    expect(s.mappings.A).toEqual({ ...MAP, prices: { Lippu: { A: 1000 } } });
  });

  it('setMapping keeps only the price values that have an amount, and the empty value', () => {
    const s = setMapping(emptyState(), 'A', {
      roles: { Lippu: 'price', Nimi: 'name1' },
      prices: { Lippu: { 'Jäsen (15 €)': 1500, 'Matti Meikäläinen': null, '': null }, Muu: { x: null } },
    });
    expect(s.mappings.A).toEqual({ roles: { Lippu: 'price', Nimi: 'name1' }, prices: { Lippu: { 'Jäsen (15 €)': 1500, '': null }, Muu: {} } });
  });

  it('pruneState drops decisions and mappings of unknown references', () => {
    let s = setMapping(addDecision(emptyState(), 'A', assign('p', 'r')), 'A', MAP);
    s = setMapping(addDecision(s, 'B', assign('q', 's')), 'B', MAP);
    s = pruneState(s, new Set(['B']));
    expect(Object.keys(s.decisions)).toEqual(['B']);
    expect(Object.keys(s.mappings)).toEqual(['B']);
  });

  it('parseState returns an empty state for unusable input', () => {
    for (const raw of [null, 'x', { version: 2 }, [], { version: 1, decisions: { '1834': [{ type: 'assign' }] } }]) {
      const s = parseState(raw);
      expect(s).toEqual(emptyState());
    }
  });

  it('parseState drops malformed entries one by one', () => {
    const s = parseState({
      version: 1,
      decisions: { A: [assign('p', 'r'), { type: 'bogus' }, 5, { type: 'resolvePayment', paymentId: 'p' }], B: 'x' },
      mappings: {
        A: { roles: { h: 'email', g: 'nope' }, prices: { h: { a: 100, b: null, c: 1.5, d: 'x' }, i: 3 } },
        B: 7,
      },
    });
    expect(s.decisions).toEqual({ A: [assign('p', 'r')] });
    expect(s.mappings).toEqual({ A: { roles: { h: 'email' }, prices: { h: { a: 100, b: null } } } });
  });

  it('round-trips through JSON', () => {
    let s = setMapping(addDecision(emptyState(), 'A', assign('p', 'r')), 'A', MAP);
    s = addDecision(s, 'A', { type: 'resolveRegistrant', registrantId: 'r2', note: 'n' });
    expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
});
