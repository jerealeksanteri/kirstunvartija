import { describe, expect, it } from 'vitest';
import { findReferences, normaliseRef } from './references';

const known = new Set(['1834', '1847']);

describe('normaliseRef', () => {
  it('keeps digits and drops leading zeros', () => {
    expect(normaliseRef('00 18-34')).toBe('1834');
    expect(normaliseRef('000')).toBe('');
  });
});

describe('findReferences', () => {
  it.each(['1834', '18 34', '1834 Matti Meikäläinen', 'Matti 1834', '1834Matti', '1834 2026', '00001834'])(
    'finds 1834 in %j',
    (t) => expect(findReferences(t, known)).toEqual(['1834']),
  );
  it('does not match inside longer numbers or unknown refs', () => {
    expect(findReferences('118340', known)).toEqual([]);
    expect(findReferences('12345', known)).toEqual([]);
    expect(findReferences('0000', new Set(['']))).toEqual([]);
  });
  it('finds several, sorted', () => {
    expect(findReferences('1834 ja 1847', known)).toEqual(['1834', '1847']);
    expect(findReferences('1847 ja 1834', known)).toEqual(['1834', '1847']);
  });
});
