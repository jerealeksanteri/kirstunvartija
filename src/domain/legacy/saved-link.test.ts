import { describe, expect, it } from 'vitest';
import type { Payment } from '../payment';
import { checkStart, normaliseSavedLink, setStatus, withSaved, type SavedLink } from './saved-link';

const URL_ = 'https://qr.mobilepay.fi/box/?phone=12345&amount=15&comment=1834&lock=1';
const old = {
  url: URL_, phone: '12345', amount: 15, reference: '1834', event: 'Pikkujoulut',
  due: '2026-11-30', lock: true, savedAt: Date.UTC(2026, 9, 1),
};
const payment: Payment = { url: URL_, phone: '12345', amount: 15, reference: '1834', event: 'Pikkujoulut', due: '2026-11-30', lock: true };
const link = (over: Partial<SavedLink> = {}): SavedLink => ({
  ...payment, savedAt: 1, id: 'id1', start: '2026-10-01', status: 'unchecked', ...over,
});
const ids = (...v: string[]) => () => v.shift() ?? 'extra';

describe('normaliseSavedLink', () => {
  it('migrates an old link', () => {
    const r = normaliseSavedLink(old, () => 'abc');
    expect(r?.link.id).toBe('abc');
    expect(r?.link.start).toBe('2026-10-01');
    expect(r?.link.status).toBe('unchecked');
    expect(r?.migrated).toBe(true);
  });

  it('start falls back to the due date', () => {
    const { savedAt: _s, ...noSaved } = old;
    expect(normaliseSavedLink(noSaved, () => 'a')?.link.start).toBe('2026-11-30');
    expect(normaliseSavedLink({ ...old, savedAt: Date.UTC(2026, 11, 20) }, () => 'a')?.link.start).toBe('2026-11-30');
    expect(normaliseSavedLink({ ...noSaved, due: undefined }, () => 'a')?.link.start).toBe('');
  });

  it('keeps a stored id, start and status', () => {
    const r = normaliseSavedLink({ ...old, id: 'keep', start: '2026-09-09', status: 'checked' }, () => 'new');
    expect(r?.link).toMatchObject({ id: 'keep', start: '2026-09-09', status: 'checked' });
    expect(r?.migrated).toBe(false);
  });

  it('rejects malformed items', () => {
    expect(normaliseSavedLink(null, () => 'a')).toBeNull();
    expect(normaliseSavedLink('x', () => 'a')).toBeNull();
    expect(normaliseSavedLink({ ...old, url: 1 }, () => 'a')).toBeNull();
    expect(normaliseSavedLink({ ...old, phone: 12345 }, () => 'a')).toBeNull();
    expect(normaliseSavedLink({ ...old, amount: '15' }, () => 'a')).toBeNull();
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

describe('withSaved', () => {
  it('re-saving the same link keeps id and status', () => {
    const other = link({ id: 'other', event: 'Muu', url: 'u2' });
    const list = [other, link({ id: 'keep', status: 'checked' })];
    const r = withSaved(list, payment, '2026-10-15', 5, '2026-12-17', ids('nope'));
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ id: 'keep', status: 'checked', start: '2026-10-15', savedAt: 5 });
    expect(r[1]).toBe(other);
  });

  it('a new link gets a new id', () => {
    const r = withSaved([], payment, '', 5, '2026-12-17', ids('fresh'));
    expect(r[0]).toMatchObject({ id: 'fresh', start: '2026-12-17', status: 'unchecked' });
  });
});

describe('setStatus', () => {
  it('only touches the given ids', () => {
    const list = [link({ id: 'a' }), link({ id: 'b' })];
    const r = setStatus(list, new Set(['b']), 'checked');
    expect(r.map((l) => l.status)).toEqual(['unchecked', 'checked']);
    expect(r[0]).toBe(list[0]);
  });
});
