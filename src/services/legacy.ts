/** What the versions before the database kept in localStorage. It is read once, for the move to the database. */

import { STORAGE_KEYS } from '../config';
import { wellFormedText } from '../domain/format';
import { UNREADABLE, type LegacyRaw } from '../domain/legacy/migrate';

/** Every method throws when localStorage itself cannot be used, so "no old data" is never a guess. */
export interface LegacyStorage {
  read(): LegacyRaw;
  /** The marker tells that this computer has had a finished database. */
  hasMarker(): boolean;
  setMarker(): void;
  /** Removes the old decisions, which have names in them. */
  removeTaxman(): void;
}

export function browserLegacy(storage: Storage): LegacyStorage {
  function value(key: string): unknown {
    const text = storage.getItem(key);
    if (text === null) return undefined;
    try {
      // Repaired as the database would store it, so that two ids cannot become the same only there.
      return JSON.parse(text, (_, v: unknown) => (typeof v === 'string' ? wellFormedText(v) : v));
    } catch {
      return UNREADABLE;
    }
  }

  return {
    read: () => ({
      settings: value(STORAGE_KEYS.settings),
      links: value(STORAGE_KEYS.saved),
      taxman: value(STORAGE_KEYS.taxman),
    }),
    hasMarker: () => storage.getItem(STORAGE_KEYS.database) !== null,
    setMarker: () => storage.setItem(STORAGE_KEYS.database, '1'),
    removeTaxman: () => storage.removeItem(STORAGE_KEYS.taxman),
  };
}
