import { afterEach, describe, expect, it } from 'vitest';
import { language, setLanguage, texts, type Texts } from '.';
import { en } from './en';
import { fi } from './fi';
import { renderAll } from './render';

const fiTexts = renderAll(fi);
const enTexts = renderAll(en);
const both = [
  ['Finnish', fiTexts],
  ['English', enTexts],
] as const;

/** Keys of English texts that keep a Finnish name on purpose, such as a MobilePay column in brackets. */
const ENGLISH_WITH_FINNISH: readonly string[] = [];

afterEach(() => setLanguage('fi'));

describe('renderAll', () => {
  it('calls a function text with markers and with ones', () => {
    const sample = { area: { plain: 'a', f: (name: string, n: number) => `${name}:${n}` } };
    expect([...renderAll(sample as unknown as Texts)]).toEqual([
      ['area.plain', 'a'],
      ['area.f', '‹1›:‹2›'],
      ['area.f#one', '1:1'],
    ]);
  });
});

describe('the two languages', () => {
  it('has the same texts in both languages', () => expect([...enTexts.keys()]).toEqual([...fiTexts.keys()]));

  it.each(both)('has no empty text in %s', (_, all) => expect([...all].filter(([, s]) => !s.trim())).toEqual([]));

  it('uses the same values in both languages', () => {
    const marks = (s: string) => [...new Set(s.match(/‹\d+›/g))].sort();
    expect([...fiTexts].filter(([k, s]) => `${marks(s)}` !== `${marks(enTexts.get(k)!)}`).map(([k]) => k)).toEqual([]);
  });

  it('has no Finnish left in the English texts', () => {
    const finnish = [...enTexts].filter(([k, s]) => /[äöÄÖ]/.test(s) && !ENGLISH_WITH_FINNISH.includes(k));
    expect(finnish).toEqual([]);
  });

  it('changes the language for everyone who reads it', () => {
    expect([language, texts.common.cancel]).toEqual(['fi', 'Peruuta']);
    setLanguage('en');
    expect([language, texts.common.cancel]).toEqual(['en', 'Cancel']);
  });
});
