import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../../texts';
import { currentGuide } from './guides';

describe('currentGuide', () => {
  afterEach(() => setLanguage('fi'));

  it('is the guide of the chosen language', () => {
    const title = () => currentGuide().split('\n')[0];
    expect(title()).toBe('# Kirstunvartija – käyttöohje');
    setLanguage('en');
    expect(title()).toBe('# Kirstunvartija – user guide');
  });
});
