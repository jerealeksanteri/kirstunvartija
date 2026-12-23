import { describe, expect, it } from 'vitest';
import { emptyData } from '../domain/data';
import { startPreview } from './preview';

function session(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    storage: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    } as Storage,
  };
}

function open(storage: Storage) {
  const r = startPreview(storage);
  if (!r.ok) throw new Error(r.failure.detail);
  return r;
}

const refs = [{ reference: '1834', name: 'Sitsit', archived: false }];

describe('startPreview', () => {
  it('starts empty and keeps the data over a reload of the tab', async () => {
    const { storage, items } = session();
    const { store, report } = open(storage);
    expect(store.data).toEqual(emptyData());
    expect(report).toBeNull();
    store.update({ ...store.data, refs });
    await store.saves.idle();
    expect([...items.keys()]).toEqual(['kirstunvartija-preview']);
    expect(open(storage).store.data).toEqual({ ...emptyData(), refs });
  });

  it.each(['{', 'null', '[]', '{"refs":[]}'])('starts empty when the stored data cannot be read: %s', (json) => {
    expect(open(session({ 'kirstunvartija-preview': json }).storage).store.data).toEqual(emptyData());
  });

  it('starts empty when sessionStorage cannot be read', () => {
    const broken = { getItem: () => { throw new Error('blocked'); } } as unknown as Storage;
    expect(open(broken).store.data).toEqual(emptyData());
  });
});
