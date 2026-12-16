import { describe, expect, it } from 'vitest';
import { checkDigit, checkReference, isReference } from './reference';

describe('checkDigit', () => {
  it('matches the Kitsas running sequence', () => {
    expect(checkDigit('182')).toBe(1); // 1821
    expect(checkDigit('183')).toBe(4); // 1834
    expect(checkDigit('184')).toBe(7); // 1847
  });
});

describe('isReference', () => {
  it.each(['1834', '1821', '1847', '18 34', '12345672'])('accepts %j', (ref) => {
    expect(isReference(ref)).toBe(true);
  });

  it.each(['1835', '183', '1'.repeat(21), 'abcd', ''])('rejects %j', (ref) => {
    expect(isReference(ref)).toBe(false);
  });
});

describe('checkReference', () => {
  it('allows an empty reference', () => {
    expect(checkReference('  ')).toEqual({ ok: true, value: '' });
  });

  it('normalises spaces', () => {
    expect(checkReference('18 34')).toEqual({ ok: true, value: '1834' });
  });

  it('rejects text', () => {
    expect(checkReference('Pikkujoulut')).toEqual({ ok: false, error: 'Vakioviite on numero, esim. 1834.' });
  });

  it('rejects too short numbers', () => {
    expect(checkReference('183')).toEqual({ ok: false, error: 'Viitenumerossa on 4–20 numeroa.' });
  });

  it('suggests the correct check digit for a typo', () => {
    const r = checkReference('1835');
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain('Tarkoititko 1834?');
  });
});
