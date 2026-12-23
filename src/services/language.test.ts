import { describe, expect, it } from 'vitest';
import { startLanguage, storeLanguage } from './language';

/** localStorage, made from a map. */
function storageOf(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries));
  const storage: Storage = {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
    clear: () => map.clear(),
  };
  return { storage, map };
}

describe('startLanguage', () => {
  it('uses the stored choice, whatever the system or the old keys say', () => {
    const { storage } = storageOf({ 'mph-lang': '"en"', 'mph-database-v1': '1' });
    expect(startLanguage(() => storage, 'fi-FI')).toBe('en');
  });

  it.each(['mph-database-v1', 'mph-mode', 'mph-settings-v1', 'mph-saved-links-v1', 'mph-taxman-v1'])(
    'stays Finnish and stores it when the app has been used before: %s',
    (key) => {
      const { storage, map } = storageOf({ [key]: '"x"' });
      expect(startLanguage(() => storage, 'en-GB')).toBe('fi');
      expect(map.get('mph-lang')).toBe('"fi"');
    },
  );

  it.each([
    ['fi', 'fi'],
    ['fi-FI', 'fi'],
    ['FI', 'fi'],
    ['en-US', 'en'],
    ['sv-FI', 'en'],
    ['fil-PH', 'en'],
    ['', 'en'],
  ])('follows the system language on a first start, and stores it: "%s" gives %s', (system, expected) => {
    const { storage, map } = storageOf({ other: '1' });
    expect(startLanguage(() => storage, system)).toBe(expected);
    expect(map.get('mph-lang')).toBe(JSON.stringify(expected));
  });

  it.each(['"sv"', '{broken', 'null', '["fi"]'])('takes the stored value %s as no choice', (value) => {
    const fresh = storageOf({ 'mph-lang': value });
    expect(startLanguage(() => fresh.storage, 'en-GB')).toBe('en');
    expect(fresh.map.get('mph-lang')).toBe('"en"');
    const used = storageOf({ 'mph-lang': value, 'mph-database-v1': '1' });
    expect(startLanguage(() => used.storage, 'en-GB')).toBe('fi');
  });

  it('does not change on the second start, when the first one has left its marker', () => {
    const { storage } = storageOf();
    expect(startLanguage(() => storage, 'en-GB')).toBe('en');
    storage.setItem('mph-database-v1', '1');
    expect(startLanguage(() => storage, 'en-GB')).toBe('en');
  });

  it.each([
    ['fi-FI', 'fi'],
    ['en-GB', 'en'],
  ])('uses the system language %s when localStorage cannot be used', (system, expected) => {
    const none = () => {
      throw new Error('no storage');
    };
    expect(startLanguage(none, system)).toBe(expected);
    const { storage } = storageOf();
    expect(startLanguage(() => ({ ...storage, setItem: none }), system)).toBe(expected);
  });
});

describe('storeLanguage', () => {
  it('stores the choice for the next start', () => {
    const { storage } = storageOf({ 'mph-lang': '"fi"' });
    expect(storeLanguage(() => storage, 'en')).toBe(true);
    expect(startLanguage(() => storage, 'fi-FI')).toBe('en');
  });

  it('tells when the choice cannot be written', () => {
    const none = () => {
      throw new Error('no storage');
    };
    const { storage } = storageOf();
    expect(storeLanguage(none, 'en')).toBe(false);
    expect(storeLanguage(() => ({ ...storage, setItem: none }), 'en')).toBe(false);
  });
});
