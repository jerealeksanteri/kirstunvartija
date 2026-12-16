import { describe, expect, it } from 'vitest';
import { findTemplateIssues, renderHtml, renderPlain, type TemplateValues } from './template';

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
