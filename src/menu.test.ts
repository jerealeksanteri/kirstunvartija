import { describe, expect, it } from 'vitest';
import page from '../index.html?raw';
import { pageText } from './ui/page-texts';

const menu = /<main id="menu-view"[\s\S]*?<\/main>/.exec(page)?.[0] ?? '';

/** The Finnish text of the section's h2, or null. */
function headingOf(section: string): string | null {
  const name = /<h2[^>]*\sdata-t="([^"]*)"/.exec(section)?.[1];
  return name === undefined ? null : pageText(name);
}

/** Each group's h2, or null, with its links in order. */
const groups = [...menu.matchAll(/<section class="menu-group"[\s\S]*?<\/section>/g)].map(([section]) => [
  headingOf(section),
  [...section.matchAll(/<a [^>]*href="([^"]*)"/g)].map((m) => m[1]),
]);

describe('the start menu', () => {
  it('groups the cards under headings, the guide last without one', () => {
    expect(groups).toEqual([
      ['Kerää maksuja', ['#/viitteet', '#/linkit']],
      ['Seuraa maksuja', ['#/maksuvalvonta', '#/perinta']],
      ['Tee kirjanpito', ['#/kirjanpito']],
      [null, ['#/ohje']],
    ]);
  });

  it('has no card outside a group', () => {
    expect(menu.match(/class="menu-card"/g)).toHaveLength(6);
    expect(groups.flatMap(([, links]) => links as string[])).toHaveLength(6);
  });
});
