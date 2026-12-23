import { describe, expect, it } from 'vitest';
import { normaliseSavedLink } from './saved-link';

const URL_ = 'https://qr.mobilepay.fi/box/?phone=12345&amount=15&comment=1834&lock=1';
const old = {
  url: URL_, phone: '12345', amount: 15, reference: '1834', event: 'Pikkujoulut',
  due: '2026-11-30', lock: true, savedAt: Date.UTC(2026, 9, 1),
};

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
