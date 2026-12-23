import { describe, expect, it } from 'vitest';
import { formatDate, formatEuro, isIsoDate, slugify, toIsoDate } from './format';

describe('format', () => {
  it('formats euros the Finnish way', () => {
    expect(formatEuro(15)).toBe('15 €');
    expect(formatEuro(12.5)).toBe('12,50 €');
    expect(formatEuro(1250.5).replace(/\s/g, ' ')).toBe('1 250,50 €');
  });

  it('formats ISO dates as d.m.yyyy', () => {
    expect(formatDate('2026-01-05')).toBe('5.1.2026');
    expect(formatDate('')).toBe('');
    expect(formatDate('nonsense')).toBe('');
  });

  it('accepts only real ISO dates', () => {
    expect(isIsoDate('2026-11-30')).toBe(true);
    expect(isIsoDate('2028-02-29')).toBe(true);
    for (const s of ['', '2026-02-29', '2026-11-31', '2026-13-01', '2026-1-5', '30.11.2026', '2026-11-30T10:00']) {
      expect(isIsoDate(s), s).toBe(false);
    }
  });

  it('converts a Date to a local ISO date', () => {
    expect(toIsoDate(new Date(2026, 11, 3))).toBe('2026-12-03');
  });

  it('slugifies event names for file names', () => {
    expect(slugify('Pikkujoulut / Christmas party')).toBe('pikkujoulut-christmas-party');
    expect(slugify('Äijäsitsit')).toBe('aijasitsit');
    expect(slugify('  ')).toBe('maksulinkki');
  });
});
