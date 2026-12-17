import { describe, expect, it } from 'vitest';
import pkg from '../../../package.json?raw';
import guide from '../../../docs/kayttoohje.md?raw';
import { APP_VERSION } from '../../config';
import { headingSlug, renderHelp } from './render';

describe('headingSlug', () => {
  it('follows the GitHub anchor rule', () => {
    expect(headingSlug('Mitä tehdä, kun summat eivät täsmää?')).toBe('mitä-tehdä-kun-summat-eivät-täsmää');
    expect(headingSlug("Bookkeeper's Helper")).toBe('bookkeepers-helper');
    expect(headingSlug('Link Generator')).toBe('link-generator');
  });

  it('numbers duplicates', () => {
    const seen = new Map<string, number>();
    expect(headingSlug('x', seen)).toBe('x');
    expect(headingSlug('x', seen)).toBe('x-1');
    expect(headingSlug('x', seen)).toBe('x-2');
  });
});

describe('renderHelp', () => {
  const r = renderHelp('## A\n[x](#a)\n![k](../public/ohje/k.png)\n[w](https://example.com)');

  it('adds ids, rewrites links and images, marks external links', () => {
    expect(r.html).toContain('id="a"');
    expect(r.html).toContain('href="#/ohje/a"');
    expect(r.html).toContain('src="ohje/k.png"');
    expect(r.html).toMatch(/<a [^>]*data-external[^>]*>w<\/a>/);
    expect(r.html).toContain('href="https://example.com"');
  });

  it('builds a table of contents from ## and ###', () => {
    expect(r.toc).toEqual([{ id: 'a', text: 'A', level: 2 }]);
    expect(renderHelp('## A\n### B').toc).toEqual([
      { id: 'a', text: 'A', level: 2 },
      { id: 'b', text: 'B', level: 3 },
    ]);
  });

  it('turns a blockquote into a notice box', () => {
    const html = renderHelp('> Varoitus').html;
    expect(html).toContain('class="callout callout--note"');
    expect(html).toContain('Varoitus');
    expect(html).not.toContain('<blockquote');
  });

  it('renders the guide with the tool sections', () => {
    const ids = renderHelp(guide).toc.map((t) => t.id);
    expect(ids).toContain('link-generator');
    expect(ids).toContain('bookkeepers-helper');
  });
});

describe('APP_VERSION', () => {
  it('equals the package.json version', () => {
    expect(APP_VERSION).toBe((JSON.parse(pkg) as { version: string }).version);
  });
});
