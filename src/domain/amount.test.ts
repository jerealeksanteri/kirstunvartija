import { describe, expect, it } from 'vitest';
import { amountParam, parseAmount } from './amount';

describe('parseAmount', () => {
  it.each([
    ['15', 15],
    ['12,50', 12.5],
    ['12.5', 12.5],
    ['1 250,50', 1250.5],
    ['15 €', 15],
    ['  7,05 ', 7.05],
  ])('parses %j', (raw, expected) => {
    expect(parseAmount(raw)).toEqual({ ok: true, value: expected });
  });

  it('treats empty input as incomplete, not as an error', () => {
    expect(parseAmount('   ')).toEqual({ ok: false, error: '' });
  });

  it.each(['abc', '12,505', '1,2,3', '-5'])('rejects %j with a format hint', (raw) => {
    const r = parseAmount(raw);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/muodossa/);
  });

  it('rejects an amount whose cents the database cannot keep exactly', () => {
    const error = 'Anna summa muodossa 15 tai 12,50.';
    for (const raw of ['90071992547409,92', '1834183418341834', '1 834 183 418 341 834,00', '9'.repeat(400)]) {
      expect(parseAmount(raw)).toEqual({ ok: false, error });
    }
    expect(parseAmount('90071992547409')).toEqual({ ok: true, value: 90071992547409 });
  });

  it('rejects zero', () => {
    expect(parseAmount('0')).toEqual({ ok: false, error: 'Summan pitää olla yli 0 €.' });
  });

  it('accepts zero only where nothing to pay is an answer', () => {
    for (const raw of ['0', '0,00', '0 €']) expect(parseAmount(raw, { allowZero: true })).toEqual({ ok: true, value: 0 });
    expect(parseAmount('-5', { allowZero: true })).toEqual({ ok: false, error: 'Anna summa muodossa 15 tai 12,50.' });
    expect(parseAmount(' ', { allowZero: true })).toEqual({ ok: false, error: '' });
  });
});

describe('amountParam', () => {
  it('omits decimals for whole euros and pads cents', () => {
    expect(amountParam(15)).toBe('15');
    expect(amountParam(12.5)).toBe('12.50');
  });
});
