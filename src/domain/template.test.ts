import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../texts';
import { DEFAULT_TEMPLATE, findTemplateIssues, MESSAGE_KEYS, PLACEHOLDER_KEYS, placeholderChips, renderHtml, renderPlain, renderPlainWith, type TemplateValues } from './template';

afterEach(() => setLanguage('fi'));

const values: TemplateValues = {
  tapahtuma: 'Sitsit',
  summa: '15 €',
  erapaiva: '20.12.2026',
  viite: '1834',
  linkki: 'https://pay.test/?a=1&b=2',
  saaja: 'Testi ry',
  tilinumero: 'FI21 1234 5600 0007 85',
  bic: '',
};
const opts = { accent: '#123456' };

describe('renderPlain', () => {
  it('substitutes placeholders and strips formatting marks', () => {
    expect(renderPlain('# Maksu: {tapahtuma}\nMaksa **{summa}**.', values)).toBe('Maksu: Sitsit\nMaksa 15 €.');
  });

  it('renders a button as "label: link" and rows as "label: value"', () => {
    expect(renderPlain('{painike: Maksa}\n- Viite: {viite}', values)).toBe('Maksa: https://pay.test/?a=1&b=2\nViite: 1834');
  });

  it('drops lines whose placeholder is empty', () => {
    expect(renderPlain('- Tili: {tilinumero}\n- BIC: {bic}', values)).toBe('Tili: FI21 1234 5600 0007 85');
  });

  it('keeps [optional] parts only when their placeholders have values', () => {
    const t = 'Maksa[ viimeistään {erapaiva}][ (BIC {bic})].';
    expect(renderPlain(t, values)).toBe('Maksa viimeistään 20.12.2026.');
  });

  it('drops a line that only held an empty optional part', () => {
    expect(renderPlain('A\n> [Huom {bic}]\nB', values)).toBe('A\nB');
  });

  it('turns --- into a dash and collapses extra blank lines', () => {
    expect(renderPlain('A\n\n\n---\n\n\nB', values)).toBe('A\n\n—\n\nB');
  });

  it('leaves unknown placeholders as literal text', () => {
    expect(renderPlain('Hei {nimi}', values)).toBe('Hei {nimi}');
  });
});

describe('renderHtml', () => {
  it('renders headings, a button with the accent colour, and a details table', () => {
    const html = renderHtml('# Otsikko\n## Ali\n{painike: Maksa nyt}\n- Saaja: {saaja}\n- Viite: {viite}', values, opts);
    expect(html).toContain('<h2 style="');
    expect(html).toContain('>Otsikko</h2>');
    expect(html).toContain('>Ali</h3>');
    expect(html).toContain('background:#123456');
    expect(html).toContain('href="https://pay.test/?a=1&amp;b=2"');
    expect(html).toContain('>Maksa nyt</a>');
    expect(html.match(/<tr>/g)).toHaveLength(1 + 2); // button row + two detail rows
    expect(html).toContain('>Testi ry</td>');
  });

  it('joins consecutive text lines with <br> and makes > lines small notes', () => {
    const html = renderHtml('Rivi 1\nRivi 2\n\n> Huom', values, opts);
    expect(html).toContain('>Rivi 1<br>Rivi 2</p>');
    expect(html).toContain('font-size:13px');
  });

  it('renders **bold** around placeholders and {linkki} as a link', () => {
    const html = renderHtml('Maksa **{summa}**: {linkki}', values, opts);
    expect(html).toContain('<strong>15 €</strong>');
    expect(html).toContain('<a href="https://pay.test/?a=1&amp;b=2"');
  });

  it('escapes template text and values', () => {
    const html = renderHtml('<b>{tapahtuma}</b>', { ...values, tapahtuma: '<img src=x>' }, opts);
    expect(html).not.toMatch(/<img|<b>/);
    expect(html).toContain('&lt;b&gt;&lt;img src=x&gt;&lt;/b&gt;');
  });
});

describe('findTemplateIssues', () => {
  it('reports unknown placeholders and a missing payment link', () => {
    expect(findTemplateIssues('Hei {nimi}')).toEqual([
      'Tuntematon kenttä {nimi} – se näkyy viestissä sellaisenaan.',
      'Pohjassa ei ole maksulinkkiä: lisää {painike: …} tai {linkki}.',
    ]);
  });

  it('accepts a template with a button', () => {
    expect(findTemplateIssues('{painike: Maksa}\n{summa}')).toEqual([]);
  });
});

describe('message templates', () => {
  const vals = (nimi: string) => ({ tapahtuma: 'X', summa: '1 €', erapaiva: '', viite: '', linkki: '', saaja: '', tilinumero: '', bic: '', nimi });

  it('renderPlainWith drops lines with empty values', () => {
    expect(renderPlainWith('Hei[ {nimi}],', vals(''), MESSAGE_KEYS)).toBe('Hei,');
    expect(renderPlainWith('Hei[ {nimi}],', vals('Matti'), MESSAGE_KEYS)).toBe('Hei Matti,');
  });

  it('unknown keys stay literal', () => {
    expect(renderPlainWith('{nimi} {foo}', vals('A'), PLACEHOLDER_KEYS)).toBe('{nimi} {foo}');
    expect(renderPlainWith('{foo} {tapahtuma}', vals('A'), MESSAGE_KEYS)).toBe('{foo} X');
  });

  it('findTemplateIssues with MESSAGE_KEYS and no link requirement', () => {
    const issues = findTemplateIssues('Hei {nimi} {foo}', MESSAGE_KEYS, false);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain('{foo}');
  });
});

describe('the language of the app', () => {
  it('does not change what the payers get', () => {
    const render = () => [renderPlain(DEFAULT_TEMPLATE, values), renderHtml(DEFAULT_TEMPLATE, values, opts), renderPlain('{painike}', values)];
    const finnish = render();
    setLanguage('en');
    expect(render()).toEqual(finnish);
  });

  it('changes the labels of the chips but not what they add', () => {
    const finnish = placeholderChips();
    setLanguage('en');
    const english = placeholderChips();
    expect(finnish[0]).toEqual({ insert: '{tapahtuma}', label: 'Tapahtuma' });
    expect(english.map((c) => c.insert)).toEqual(finnish.map((c) => c.insert));
    // BIC has the same name everywhere.
    expect(english.filter((c, i) => c.label === finnish[i]!.label).map((c) => c.label)).toEqual(['BIC']);
    // Every field that a chip adds is one that the template knows, and none is missing.
    expect(findTemplateIssues(english.map((c) => c.insert).join(' '))).toEqual([]);
    const added = english.map((c) => /^\{(\w+)/.exec(c.insert)![1]!);
    expect(added.filter((key) => key !== 'painike')).toEqual([...PLACEHOLDER_KEYS]);
  });
});
