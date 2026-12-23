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
const ENGLISH_WITH_FINNISH: readonly string[] = [
  // The event name goes to the payers, so the example shows it in both languages.
  'page.links.namePlaceholder',
  // MobilePay's name of the choice, in brackets after the English one.
  'bookkeeping.errors.reportMessage',
  'bookkeeping.errors.reportMessage#one1',
  'taxman.download.report',
  'taxman.download.report#one1',
  'taxman.download.reports',
  'taxman.download.reports#one1',
  'taxman.download.reports#one2',
  'taxman.files.missingColumn',
  'taxman.files.missingColumn#one1',
];

/** Keys of texts that are the same in English as in Finnish on purpose, such as a name. */
const SAME_IN_BOTH: readonly string[] = [
  'common.ok',
  'page.language.fi',
  'page.language.en',
  'page.links.amountPlaceholder',
  'page.links.currency',
  'page.settings.ibanPlaceholder',
  'page.settings.bic',
  'settings.template.fields.bic',
  'settings.template.exampleOrganisation',
];

/** Keys of the texts that do not use the same values in both languages. */
function differentValues(first: ReadonlyMap<string, string>, second: ReadonlyMap<string, string>): string[] {
  const marks = (s = '') => [...new Set(s.match(/‹\d+›/g))].sort().join();
  return [...first].filter(([k, s]) => marks(s) !== marks(second.get(k))).map(([k]) => k);
}

afterEach(() => setLanguage('fi'));

describe('renderAll', () => {
  it('calls a function text with markers, and with a one in each place in turn', () => {
    const sample = { area: { plain: 'a', f: (name: string, n: number) => `${name}:${n}` } };
    expect([...renderAll(sample as unknown as Texts)]).toEqual([
      ['area.plain', 'a'],
      ['area.f', '‹1›:‹2›'],
      ['area.f#one1', '1:‹2›'],
      ['area.f#one2', '‹1›:1'],
    ]);
  });

  it('shows a value that a singular drops', () => {
    const render = (f: (name: string, n: number) => string) => renderAll({ f } as unknown as Texts);
    const whole = render((name, n) => (n === 1 ? `${name}: yksi` : `${name}: ${n}`));
    const dropped = render((name, n) => (n === 1 ? 'one' : `${name}: ${n}`));
    expect(differentValues(whole, dropped)).toEqual(['f#one2']);
  });
});

describe('the two languages', () => {
  it('has the same texts in both languages', () => expect([...enTexts.keys()]).toEqual([...fiTexts.keys()]));

  it.each(both)('has no empty text in %s', (_, all) => expect([...all].filter(([, s]) => !s.trim())).toEqual([]));

  it('uses the same values in both languages', () => expect(differentValues(fiTexts, enTexts)).toEqual([]));

  it('has no Finnish left in the English texts', () => {
    const finnish = [...enTexts].filter(([k, s]) => /[äöÄÖ]/.test(s) && !ENGLISH_WITH_FINNISH.includes(k));
    expect(finnish).toEqual([]);
  });

  it('has no English text that is still the Finnish one', () => {
    expect([...enTexts].filter(([k, s]) => s === fiTexts.get(k) && !SAME_IN_BOTH.includes(k))).toEqual([]);
  });

  it('lists no key that no longer needs listing', () => {
    expect(SAME_IN_BOTH.filter((k) => !enTexts.has(k) || enTexts.get(k) !== fiTexts.get(k))).toEqual([]);
    expect(ENGLISH_WITH_FINNISH.filter((k) => !/[äöÄÖ]/.test(enTexts.get(k) ?? ''))).toEqual([]);
  });

  it('changes the language for everyone who reads it', () => {
    expect([language, texts.common.cancel]).toEqual(['fi', 'Peruuta']);
    setLanguage('en');
    expect([language, texts.common.cancel]).toEqual(['en', 'Cancel']);
  });
});
