/**
 * index.html has no texts of its own: it names them, and fillPage() puts them in. The page is read here as a string.
 */
import { afterEach, describe, expect, it } from 'vitest';
import page from '../../index.html?raw';
import { setLanguage, texts } from '../texts';
import { fillPage, pageText } from './page-texts';

const ATTRIBUTES = ['aria-label', 'title', 'placeholder', 'href'];
const LANGUAGES = ['fi', 'en'] as const;

/** The body without comments and the icon sprite, as tags and the texts between them. */
const tokens: readonly string[] =
  page
    .slice(page.indexOf('<body>') + '<body>'.length, page.indexOf('</body>'))
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<svg [^>]*\shidden>[\s\S]*?<\/svg>/, '')
    .match(/<[^>]*>|[^<]+/g) ?? [];
const tags = tokens.filter((t) => t.startsWith('<') && !t.startsWith('</'));

const named = tags.flatMap((tag) => [...tag.matchAll(/\sdata-t(?:-[a-z-]+)?="([^"]*)"/g)].map((m) => m[1]!));

/** Every path of a text under texts.page. */
function paths(value: object, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, inner]) =>
    typeof inner === 'string' ? [prefix + key] : paths(inner as object, `${prefix}${key}.`),
  );
}

afterEach(() => setLanguage('fi'));

describe('the texts that index.html names', () => {
  it.each(LANGUAGES)('are all there in %s', (language) => {
    setLanguage(language);
    expect(named.length).toBeGreaterThan(0);
    expect(named.filter((name) => !pageText(name).trim())).toEqual([]);
  });

  it('are all the texts of the page', () => {
    expect(paths(texts.page).filter((path) => !named.includes(path))).toEqual([]);
  });

  it('uses only the attributes that are filled in', () => {
    const attributes = tags.flatMap((tag) => [...tag.matchAll(/\sdata-t-([a-z-]+)=/g)].map((m) => m[1]!));
    expect(attributes.filter((a) => !ATTRIBUTES.includes(a))).toEqual([]);
  });
});

describe('index.html', () => {
  /** The name of the app, the language switch, and the group names of the reference pattern: the same in every language. */
  const SAME_EVERYWHERE = ['Kirstunvartija', 'FI', 'EN', '(?<myyntipaikka>…)', '(?<paiva>…)'];
  const decoded = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

  it('has no text of its own', () => {
    const written = tokens
      .filter((t) => !t.startsWith('<'))
      .map((t) => decoded(t).trim())
      .filter((t) => !SAME_EVERYWHERE.includes(t) && /\p{L}/u.test(t));
    expect(written).toEqual([]);
  });

  it('has no label, title or placeholder written in it', () => {
    expect(tags.filter((tag) => /\s(aria-label|title|placeholder)=/.test(tag))).toEqual([]);
  });

  it('names every link to a section of the guide, so that it is translated and checked', () => {
    expect(tags.filter((tag) => /\shref="#\/ohje\//.test(tag))).toEqual([]);
  });

  it('leaves an element that names a text empty', () => {
    const filled = tokens.filter((t, i) => {
      const name = /^<([\w-]+)[^>]*\sdata-t="/.exec(t)?.[1];
      return name !== undefined && tokens[i + 1] !== `</${name}>`;
    });
    expect(filled).toEqual([]);
  });
});

describe('pageText', () => {
  it('gives the text at a path, in the chosen language', () => {
    expect(pageText('menu.title')).toBe('Mitä haluat tehdä?');
    setLanguage('en');
    expect(pageText('menu.title')).toBe('What would you like to do?');
  });

  it.each(['menu.nothing', 'menu', 'nothing.title', 'menu.title.length'])('throws for %s', (path) => {
    expect(() => pageText(path)).toThrow(path);
  });
});

describe('fillPage', () => {
  it('fills the texts and attributes, and sets the language of the page', () => {
    const element = (attributes: Record<string, string>) => ({
      attributes,
      textContent: '',
      getAttribute: (name: string) => attributes[name] ?? null,
      setAttribute: (name: string, value: string) => void (attributes[name] = value),
    });
    const heading = element({ 'data-t': 'menu.title' });
    const link = element({ 'data-t-href': 'links.guideHref', 'data-t-aria-label': 'topbar.guide' });
    const root = {
      documentElement: { lang: 'fi' },
      querySelectorAll: (selector: string) => [heading, link].filter((e) => selector.slice(1, -1) in e.attributes),
    };

    setLanguage('en');
    fillPage(root as unknown as Document);

    expect(heading.textContent).toBe('What would you like to do?');
    expect(link.attributes).toMatchObject({ href: '#/ohje/payment-links', 'aria-label': 'User guide' });
    expect(root.documentElement.lang).toBe('en');
  });
});
