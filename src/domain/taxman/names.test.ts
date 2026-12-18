import { describe, expect, it } from 'vitest';
import { bestTier, compareNames, nameWords, TIER_RANK } from './names';

const cmp = (a: string, b: string) => compareNames(nameWords(a), nameWords(b));

describe('nameWords', () => {
  it('splits, lowercases, dedupes and sorts', () => {
    expect(nameWords('  Anna-Liisa  VIRTANEN, ')).toEqual(['anna', 'liisa', 'virtanen']);
  });
  it('folds accents and splits on digits', () => {
    expect(nameWords('Åsa Öhman-Ärje')).toEqual(['arje', 'asa', 'ohman']);
    expect(nameWords('Matti2Meikalainen')).toEqual(['matti', 'meikalainen']);
  });
});

describe('compareNames', () => {
  it('certain regardless of order and extra payer words', () => {
    expect(cmp('Matti Meikalainen', 'MEIKÄLÄINEN MATTI JUHANI')).toBe('certain');
  });
  it('likely on prefix or one edit', () => {
    expect(cmp('Jere Testinen', 'Jeremias Testinen')).toBe('likely');
    expect(cmp('Matti Meikäläinen', 'Mati Meikäläinen')).toBe('likely');
  });
  it('not likely when two words differ', () => {
    expect(cmp('Matti Meikäläinen', 'Mati Meikäläisen')).not.toBe('likely');
    expect(cmp('Jere Testinen', 'Jeremias Testinan')).toBe('none');
  });
  it('weak on one shared word', () => {
    expect(cmp('Liisa Virtanen', 'Pekka Virtanen')).toBe('weak');
  });
  it('none otherwise', () => {
    expect(cmp('Liisa Virtanen', 'Testi Asiakas')).toBe('none');
  });
  it('a single-word name is never certain', () => {
    expect(compareNames(['matti'], ['matti', 'meikalainen'])).toBe('weak');
  });
  it('treats duplicates as sets', () => {
    expect(compareNames(['matti', 'matti'], ['matti', 'meikalainen'])).toBe('weak');
  });
});

describe('bestTier', () => {
  it('picks the best pair', () => {
    expect(
      bestTier(
        [nameWords('Liisa Virtanen'), nameWords('Matti Meikalainen')],
        [nameWords('Testi Asiakas'), nameWords('Meikäläinen Matti')],
      ),
    ).toBe('certain');
    expect(bestTier([], [nameWords('a b')])).toBe('none');
  });
  it('ranks tiers', () => {
    expect(TIER_RANK).toEqual({ certain: 3, likely: 2, weak: 1, none: 0 });
  });
});
