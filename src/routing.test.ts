import { describe, expect, it } from 'vitest';
import { parseRoute } from './routing';

describe('parseRoute', () => {
  it('maps hashes to views', () => {
    expect(parseRoute('')).toEqual({ view: 'menu' });
    expect(parseRoute('#/')).toEqual({ view: 'menu' });
    expect(parseRoute('#/linkit')).toEqual({ view: 'links' });
    expect(parseRoute('#/viitteet')).toEqual({ view: 'references' });
    expect(parseRoute('#/kirjanpito')).toEqual({ view: 'bookkeeping' });
    expect(parseRoute('#/maksuvalvonta')).toEqual({ view: 'taxman' });
    expect(parseRoute('#/asetukset')).toEqual({ view: 'settings', template: false });
    expect(parseRoute('#/asetukset/pohja')).toEqual({ view: 'settings', template: true });
  });

  it('maps the guide and its sections', () => {
    expect(parseRoute('#/ohje')).toEqual({ view: 'help', section: null });
    expect(parseRoute('#/ohje/tammikuu')).toEqual({ view: 'help', section: 'tammikuu' });
  });

  it('maps Perintä and its cases', () => {
    expect(parseRoute('#/perinta')).toEqual({ view: 'debts', debt: null });
    expect(parseRoute('#/perinta/abc-1')).toEqual({ view: 'debts', debt: 'abc-1' });
    expect(parseRoute('#/perinta/a%2Fb')).toEqual({ view: 'debts', debt: 'a/b' });
  });

  it('falls back to the menu for unknown hashes', () => {
    expect(parseRoute('#/tuntematon')).toEqual({ view: 'menu' });
  });
});
