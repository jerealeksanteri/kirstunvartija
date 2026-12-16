import { describe, expect, it } from 'vitest';
import { formatDate, formatEuro, slugify, toIsoDate } from './format';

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

  it('converts a Date to a local ISO date', () => {
    expect(toIsoDate(new Date(2026, 11, 3))).toBe('2026-12-03');
  });

  it('slugifies event names for file names', () => {
    expect(slugify('Pikkujoulut / Christmas party')).toBe('pikkujoulut-christmas-party');
    expect(slugify('Äijäsitsit')).toBe('aijasitsit');
    expect(slugify('  ')).toBe('maksulinkki');
  });
});
