import { describe, expect, it } from 'vitest';
import { centsForClipboard, formatCents, parseCents, parseDate } from './values';

describe('parseCents', () => {
  it('parses Finnish and plain decimal amounts', () => {
    expect(parseCents('+0,9')).toBe(90);
    expect(parseCents('-12,50')).toBe(-1250);
    expect(parseCents('17.00')).toBe(1700);
    expect(parseCents('-133.60')).toBe(-13360);
    expect(parseCents('1 234,50')).toBe(123450);
    expect(parseCents('1 234,50')).toBe(123450);
    expect(parseCents('5')).toBe(500);
  });

  it('rejects anything else', () => {
    expect(parseCents('')).toBeNull();
    expect(parseCents('abc')).toBeNull();
    expect(parseCents('1,2,3')).toBeNull();
    expect(parseCents('1,234')).toBeNull();
  });
});

describe('parseDate', () => {
  it('converts Finnish and ISO dates to ISO', () => {
    expect(parseDate('01.10.2026')).toBe('2026-10-01');
    expect(parseDate('2026-01-08')).toBe('2026-01-08');
    expect(parseDate('2026-01-08 16:40:38')).toBe('2026-01-08');
  });

  it('rejects impossible or malformed dates', () => {
    expect(parseDate('31.02.2026')).toBeNull();
    expect(parseDate('')).toBeNull();
    expect(parseDate('8.1.26')).toBeNull();
  });
});

describe('formatCents', () => {
  it('formats with no-break space grouping and a real minus', () => {
    expect(formatCents(123450)).toBe('1 234,50');
    expect(formatCents(-240)).toBe('−2,40');
    expect(formatCents(0)).toBe('0,00');
  });
});

describe('centsForClipboard', () => {
  it('formats plainly for pasting', () => {
    expect(centsForClipboard(123450)).toBe('1234,50');
    expect(centsForClipboard(-240)).toBe('-2,40');
    expect(centsForClipboard(5)).toBe('0,05');
  });
});
