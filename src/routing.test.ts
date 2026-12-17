import { describe, expect, it } from 'vitest';
import { parseRoute } from './routing';

describe('parseRoute', () => {
  it('maps hashes to views', () => {
    expect(parseRoute('')).toEqual({ view: 'menu' });
    expect(parseRoute('#/')).toEqual({ view: 'menu' });
    expect(parseRoute('#/linkit')).toEqual({ view: 'links' });
    expect(parseRoute('#/kirjanpito')).toEqual({ view: 'bookkeeping' });
    expect(parseRoute('#/asetukset')).toEqual({ view: 'settings', template: false });
    expect(parseRoute('#/asetukset/pohja')).toEqual({ view: 'settings', template: true });
  });

  it('falls back to the menu for unknown hashes', () => {
    expect(parseRoute('#/tuntematon')).toEqual({ view: 'menu' });
  });
});
