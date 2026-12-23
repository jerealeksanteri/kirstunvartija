import { describe, expect, it } from 'vitest';
import page from '../index.html?raw';

const menu = /<main id="menu-view"[\s\S]*?<\/main>/.exec(page)?.[0] ?? '';

/** Each group's h2, or null, with its links in order. */
const groups = [...menu.matchAll(/<section class="menu-group"[\s\S]*?<\/section>/g)].map(([section]) => [
  /<h2[^>]*>([^<]*)<\/h2>/.exec(section)?.[1] ?? null,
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
